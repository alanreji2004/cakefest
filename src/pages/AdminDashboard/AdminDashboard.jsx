import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Cake,
  IndianRupee,
  PackageCheck,
  Clock,
  Ban,
  PlusCircle,
  FileDown,
  ClipboardList,
  ShieldAlert,
  Store,
  Smartphone,
  Banknote,
  ExternalLink,
  Tag,
  FileSpreadsheet
} from 'lucide-react';
import AdminHeader from '../../components/AdminHeader/AdminHeader';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import FestivalCategoryManager from './FestivalCategoryManager';
import { subscribeToOrders } from '../../services/orderService';
import { subscribeToCakes } from '../../services/cakeService';
import { formatCurrency } from '../../utils/currency';
import {
  exportOrdersToCSV,
  downloadOrderStickersPDF,
  downloadCakeCountPDF
} from '../../utils/exportUtils';
import { useToast } from '../../context/ToastContext';
import styles from './AdminDashboard.module.css';

export default function AdminDashboard() {
  const [orders, setOrders] = useState([]);
  const [cakes, setCakes] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingCakes, setLoadingCakes] = useState(true);
  const toast = useToast();

  useEffect(() => {
    const unsubOrders = subscribeToOrders((data) => {
      setOrders(data);
      setLoadingOrders(false);
    });

    const unsubCakes = subscribeToCakes((data) => {
      setCakes(data);
      setLoadingCakes(false);
    }, false);

    return () => {
      unsubOrders();
      unsubCakes();
    };
  }, []);

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const activeOrders = orders.filter((o) => (o.status || 'active').toLowerCase() === 'active').length;
    const completedOrders = orders.filter((o) => (o.status || '').toLowerCase() === 'completed').length;
    const cancelledOrders = orders.filter((o) => (o.status || '').toLowerCase() === 'cancelled' || o.isDeactivated).length;

    const totalCakesAvailable = cakes.filter((c) => c.isActive !== false).length;
    const totalCakesInCatalogue = cakes.length;

    const nonCancelledOrders = orders.filter((o) => (o.status || 'active').toLowerCase() !== 'cancelled' && !o.isDeactivated);
    const totalQuantityOrdered = nonCancelledOrders.reduce((sum, o) => sum + (Number(o.totalItems) || 0), 0);
    const totalRevenue = nonCancelledOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    return {
      totalOrders,
      activeOrders,
      completedOrders,
      cancelledOrders,
      totalCakesAvailable,
      totalCakesInCatalogue,
      totalQuantityOrdered,
      totalRevenue,
    };
  }, [orders, cakes]);

  const counterStats = useMemo(() => {
    return [1, 2, 3, 4].map((num) => {
      const counterOrders = orders.filter((o) => {
        const isCompleted = (o.status || '').toLowerCase() === 'completed' && !o.isDeactivated;
        const orderCounter = Number(o.counterNumber);
        return isCompleted && orderCounter === num;
      });

      const totalCollected = counterOrders.reduce(
        (sum, o) => sum + (Number(o.totalAmount) || 0),
        0
      );

      const gpayTotal = counterOrders
        .filter((o) => (o.paymentMode || '').toLowerCase() === 'gpay')
        .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

      const cashTotal = counterOrders
        .filter((o) => (o.paymentMode || '').toLowerCase() === 'cash')
        .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

      return {
        counterNumber: num,
        totalCollected,
        gpayTotal,
        cashTotal,
        ordersCount: counterOrders.length,
      };
    });
  }, [orders]);

  const handleExportCSV = () => {
    exportOrdersToCSV(
      orders,
      `st_marys_cakefest_orders_${new Date().toISOString().slice(0, 10)}.csv`,
      cakes
    );
    toast.success(`Exported ${orders.length} orders to CSV.`);
  };

  const handleDownloadStickers = () => {
    try {
      const count = downloadOrderStickersPDF(orders);
      toast.success(`Generated 3-column A4 sticker sheet for ${count} order(s).`);
    } catch (err) {
      toast.warning(err.message || 'No printable orders available.');
    }
  };

  const handleDownloadCakeCount = () => {
    try {
      const { totalCount } = downloadCakeCountPDF(orders, cakes);
      toast.success(`Downloaded Cake Count PDF (Total Count: ${totalCount} cakes).`);
    } catch (err) {
      toast.error('Failed to generate cake count PDF: ' + err.message);
    }
  };

  const isLoading = loadingOrders && loadingCakes;

  return (
    <div className={styles.adminPage}>
      <AdminHeader />

      <main className={`container-admin ${styles.mainContent}`}>

        <div className={styles.welcomeBar}>
          <div>
            <h1 className={styles.welcomeTitle}>Dashboard Overview</h1>
            <p className={styles.welcomeSubtitle}>
              Real-time monitoring of festival cake sales, token allocations, and customer orders.
            </p>
          </div>

          <div className={styles.topActions}>
            <Link
              to="/counter"
              className={styles.exportBtn}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Counter Fulfillment Station"
            >
              <Store size={16} />
              <span>Counter Portal</span>
            </Link>

            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleDownloadStickers}
              disabled={orders.length === 0}
              title="Download 3-column A4 packing stickers PDF"
            >
              <Tag size={16} />
              <span>Stickers (PDF)</span>
            </button>

            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleDownloadCakeCount}
              disabled={orders.length === 0 && cakes.length === 0}
              title="Download Excel-style Cake Count PDF with Total Count"
            >
              <FileSpreadsheet size={16} />
              <span>Cake Count (PDF)</span>
            </button>

            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleExportCSV}
              disabled={orders.length === 0}
              title="Download all orders in CSV format (cake columns)"
            >
              <FileDown size={16} />
              <span>Export CSV</span>
            </button>

            <Link to="/admin/cakes" className={styles.addCakeBtn}>
              <PlusCircle size={16} />
              <span>Add Cake</span>
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.loadingWrapper}>
            <LoadingSpinner message="Loading live festival metrics from Firestore..." size="large" />
          </div>
        ) : (
          <>
            {/* KPI Stat Cards Grid */}
            <div className={styles.statsGrid}>
              {/* Total Revenue */}
              <div className={`${styles.statCard} ${styles.statPrimary}`}>
                <div className={styles.statHeader}>
                  <span className={styles.statLabel}>Total Festival Revenue</span>
                  <div className={styles.statIconBadge}>
                    <IndianRupee size={18} />
                  </div>
                </div>
                <div className={styles.statValue}>
                  {formatCurrency(stats.totalRevenue, true)}
                </div>
                <div className={styles.statFooter}>
                  <span>From active & completed orders</span>
                </div>
              </div>

              {/* Total Orders */}
              <div className={styles.statCard}>
                <div className={styles.statHeader}>
                  <span className={styles.statLabel}>Total Orders Placed</span>
                  <div className={styles.statIconBadge}>
                    <ShoppingBag size={18} />
                  </div>
                </div>
                <div className={styles.statValue}>{stats.totalOrders}</div>
                <div className={styles.statFooter}>
                  <span className={styles.highlightText}>{stats.activeOrders} active</span>
                  <span> • {stats.completedOrders} completed</span>
                </div>
              </div>

              {/* Cakes Ordered */}
              <div className={styles.statCard}>
                <div className={styles.statHeader}>
                  <span className={styles.statLabel}>Cakes Ordered</span>
                  <div className={styles.statIconBadge}>
                    <PackageCheck size={18} />
                  </div>
                </div>
                <div className={styles.statValue}>{stats.totalQuantityOrdered}</div>
                <div className={styles.statFooter}>
                  <span>Cumulative units across festival</span>
                </div>
              </div>

              {/* Active Cake Varieties */}
              <div className={styles.statCard}>
                <div className={styles.statHeader}>
                  <span className={styles.statLabel}>Active Cake Varieties</span>
                  <div className={styles.statIconBadge}>
                    <Cake size={18} />
                  </div>
                </div>
                <div className={styles.statValue}>
                  {stats.totalCakesAvailable} <span className={styles.statSubValue}>/ {stats.totalCakesInCatalogue}</span>
                </div>
                <div className={styles.statFooter}>
                  <span>In stock for customers</span>
                </div>
              </div>
            </div>

            {/* Status Breakdown Pills */}
            <div className={styles.statusBreakdown}>
              <div className={styles.breakdownItem}>
                <Clock size={16} className={styles.activeStatusIcon} />
                <span className={styles.breakdownLabel}>Active / Pending Pickup:</span>
                <strong className={styles.breakdownValue}>{stats.activeOrders}</strong>
              </div>
              <div className={styles.breakdownDivider}>|</div>
              <div className={styles.breakdownItem}>
                <PackageCheck size={16} className={styles.completedStatusIcon} />
                <span className={styles.breakdownLabel}>Completed & Picked Up:</span>
                <strong className={styles.breakdownValue}>{stats.completedOrders}</strong>
              </div>
              <div className={styles.breakdownDivider}>|</div>
              <div className={styles.breakdownItem}>
                <Ban size={16} className={styles.cancelledStatusIcon} />
                <span className={styles.breakdownLabel}>Cancelled / Deactivated:</span>
                <strong className={styles.breakdownValue}>{stats.cancelledOrders}</strong>
              </div>
            </div>

            {/* Delivery Counter Collections (4 Cards per Counter) */}
            <div className={styles.counterSection}>
              <div className={styles.counterSectionHeader}>
                <div className={styles.counterSectionTitleGroup}>
                  <div className={styles.counterSectionIcon}>
                    <Store size={18} />
                  </div>
                  <div>
                    <h2 className={styles.counterSectionTitle}>Delivery Counter Collections</h2>
                    <p className={styles.counterSectionSub}>
                      Live breakdown of collections, GPay, and cash across all 4 fulfillment stations.
                    </p>
                  </div>
                </div>
                <Link to="/counter" className={styles.openCounterLink} target="_blank" rel="noopener noreferrer">
                  <span>Open Delivery Counter</span>
                  <ExternalLink size={14} />
                </Link>
              </div>

              <div className={styles.statsGrid}>
                {counterStats.map((c) => (
                  <div key={c.counterNumber} className={styles.counterStatCard}>
                    <div className={styles.statHeader}>
                      <span className={styles.counterCardBadge}>Counter {c.counterNumber}</span>
                      <div className={styles.counterIconBadge}>
                        <Store size={16} />
                      </div>
                    </div>

                    <div className={styles.counterBigAmount}>
                      {formatCurrency(c.totalCollected, true)}
                    </div>

                    <div className={styles.counterPaymentBreakdown}>
                      <div className={styles.paymentSplitItem}>
                        <div className={styles.splitIconLabel}>
                          <Smartphone size={13} className={styles.gpayIcon} />
                          <span>GPay / UPI:</span>
                        </div>
                        <strong className={styles.gpayVal}>{formatCurrency(c.gpayTotal)}</strong>
                      </div>

                      <div className={styles.paymentSplitItem}>
                        <div className={styles.splitIconLabel}>
                          <Banknote size={13} className={styles.cashIcon} />
                          <span>Cash:</span>
                        </div>
                        <strong className={styles.cashVal}>{formatCurrency(c.cashTotal)}</strong>
                      </div>
                    </div>

                    <div className={styles.counterCardFooter}>
                      <span>{c.ordersCount} {c.ordersCount === 1 ? 'order' : 'orders'} fulfilled</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Festival Category Management Provision */}
            <FestivalCategoryManager cakes={cakes} />

            {/* Administrative Management Navigation Hub */}
            <div className={styles.navCardsGrid}>
              <Link to="/admin/orders" className={styles.navActionCard}>
                <div className={styles.navCardIcon}>
                  <ClipboardList size={22} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Customer Orders Hub</h3>
                  <p className={styles.navCardDesc}>
                    Live tracking of customer tokens, pickup statuses, mobile contacts, and fulfillment.
                  </p>
                </div>
              </Link>

              <Link to="/counter" className={styles.navActionCard} target="_blank" rel="noopener noreferrer">
                <div className={styles.navCardIcon}>
                  <Store size={22} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Delivery Counter Portal</h3>
                  <p className={styles.navCardDesc}>
                    Counter login (Counters 1-4), order search, GPay/Cash mark collected, and revoke status.
                  </p>
                </div>
              </Link>

              <Link to="/admin/cakes" className={styles.navActionCard}>
                <div className={styles.navCardIcon}>
                  <Cake size={22} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Cake Catalogue & Stock</h3>
                  <p className={styles.navCardDesc}>
                    Add cake varieties, manage pricing, image links, stock limits, and storefront status.
                  </p>
                </div>
              </Link>

              <Link to="/admin/danger-zone" className={`${styles.navActionCard} ${styles.dangerCard}`}>
                <div className={`${styles.navCardIcon} ${styles.dangerCardIcon}`}>
                  <ShieldAlert size={22} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Administrative Danger Zone</h3>
                  <p className={styles.navCardDesc}>
                    Reset token counter to #001, purge orders with automated #001 counter reset, and audit logs.
                  </p>
                </div>
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
