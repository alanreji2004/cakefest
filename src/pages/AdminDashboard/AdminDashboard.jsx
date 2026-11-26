import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShoppingBag, 
  Cake, 
  IndianRupee, 
  PackageCheck, 
  Clock, 
  Ban, 
  ArrowUpRight, 
  PlusCircle, 
  FileDown
} from 'lucide-react';
import AdminHeader from '../../components/AdminHeader/AdminHeader';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import { subscribeToOrders } from '../../services/orderService';
import { subscribeToCakes } from '../../services/cakeService';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { formatDateTime, exportOrdersToCSV } from '../../utils/exportUtils';
import styles from './AdminDashboard.module.css';

export default function AdminDashboard() {
  const [orders, setOrders] = useState([]);
  const [cakes, setCakes] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingCakes, setLoadingCakes] = useState(true);

  // Real-time Firestore subscriptions
  useEffect(() => {
    const unsubOrders = subscribeToOrders((data) => {
      setOrders(data);
      setLoadingOrders(false);
    });

    const unsubCakes = subscribeToCakes((data) => {
      setCakes(data);
      setLoadingCakes(false);
    }, false); // include active and inactive

    return () => {
      unsubOrders();
      unsubCakes();
    };
  }, []);

  // Compute analytics
  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const activeOrders = orders.filter((o) => (o.status || 'active').toLowerCase() === 'active').length;
    const completedOrders = orders.filter((o) => (o.status || '').toLowerCase() === 'completed').length;
    const cancelledOrders = orders.filter((o) => (o.status || '').toLowerCase() === 'cancelled' || o.isDeactivated).length;

    const totalCakesAvailable = cakes.filter((c) => c.isActive !== false).length;
    const totalCakesInCatalogue = cakes.length;

    // Total quantity of cakes ordered across non-cancelled orders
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

  // Recent 6 orders
  const recentOrders = useMemo(() => {
    return orders.slice(0, 6);
  }, [orders]);

  const handleExportCSV = () => {
    exportOrdersToCSV(orders, `st_marys_cakefest_orders_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const isLoading = loadingOrders && loadingCakes;

  return (
    <div className={styles.adminPage}>
      <AdminHeader />

      <main className={`container-admin ${styles.mainContent}`}>
        {/* Welcome & Quick Action Bar */}
        <div className={styles.welcomeBar}>
          <div>
            <h1 className={styles.welcomeTitle}>Dashboard Overview</h1>
            <p className={styles.welcomeSubtitle}>
              Real-time monitoring of festival cake sales, token allocations, and customer orders.
            </p>
          </div>

          <div className={styles.topActions}>
            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleExportCSV}
              disabled={orders.length === 0}
              title="Download all orders in CSV format"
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

              {/* Total Quantity Ordered */}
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

              {/* Cakes in Catalogue */}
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

            {/* Recent Orders Section */}
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div className={styles.sectionHeaderLeft}>
                  <h2 className={styles.sectionTitle}>Recent Orders</h2>
                  <span className={styles.liveIndicator}>
                    <span className={styles.pulsingDot}></span> Live Firestore
                  </span>
                </div>

                <Link to="/admin/orders" className={styles.viewAllLink}>
                  <span>View All Orders ({orders.length})</span>
                  <ArrowUpRight size={16} />
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <div className={styles.emptyTable}>
                  <ShoppingBag size={38} className={styles.emptyTableIcon} />
                  <p className={styles.emptyTableTitle}>No orders placed yet</p>
                  <p className={styles.emptyTableSub}>
                    When customers place orders from the storefront, their consecutive tokens and details will appear here automatically in real time.
                  </p>
                </div>
              ) : (
                <div className={styles.tableResponsive}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Token #</th>
                        <th>Customer</th>
                        <th>Mobile</th>
                        <th>Cakes Summary</th>
                        <th>Items</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Ordered At</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => {
                        const itemsSummary = (order.items || [])
                          .map((i) => `${i.cakeNameSnapshot || i.name} (${i.quantity})`)
                          .join(', ');

                        return (
                          <tr key={order.id}>
                            <td>
                              <span className={styles.tokenTag}>
                                {formatTokenNumber(order.tokenNumber)}
                              </span>
                            </td>
                            <td>
                              <strong className={styles.customerName}>{order.customerName}</strong>
                            </td>
                            <td className={styles.mobileCol}>{order.mobileNumber}</td>
                            <td className={styles.summaryCol} title={itemsSummary}>
                              {itemsSummary}
                            </td>
                            <td>{order.totalItems}</td>
                            <td className={styles.amountCol}>
                              {formatCurrency(order.totalAmount)}
                            </td>
                            <td>
                              <span className={`badge ${
                                order.status === 'completed'
                                  ? 'badge-success'
                                  : order.status === 'cancelled'
                                  ? 'badge-danger'
                                  : 'badge-warning'
                              }`}>
                                {order.status || 'active'}
                              </span>
                            </td>
                            <td className={styles.dateCol}>
                              {formatDateTime(order.createdAt)}
                            </td>
                            <td>
                              <Link
                                to="/admin/orders"
                                className={styles.manageOrderBtn}
                                title="Manage Order"
                              >
                                Manage
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quick Navigation Cards */}
            <div className={styles.navCardsGrid}>
              <Link to="/admin/cakes" className={styles.navActionCard}>
                <div className={styles.navCardIcon}>
                  <Cake size={24} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Cake Catalogue Management</h3>
                  <p className={styles.navCardDesc}>
                    Add new cake varieties, edit weights and pricing, update photos, and toggle stock availability.
                  </p>
                </div>
              </Link>

              <Link to="/admin/orders" className={styles.navActionCard}>
                <div className={styles.navCardIcon}>
                  <ShoppingBag size={24} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Full Order Management</h3>
                  <p className={styles.navCardDesc}>
                    Search by token, customer, or phone number. Edit order items, recalculate totals, and mark pickups.
                  </p>
                </div>
              </Link>

              <Link to="/admin/danger-zone" className={`${styles.navActionCard} ${styles.dangerCard}`}>
                <div className={`${styles.navCardIcon} ${styles.dangerCardIcon}`}>
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h3 className={styles.navCardTitle}>Danger Zone & Event Reset</h3>
                  <p className={styles.navCardDesc}>
                    Reset consecutive token counter, clear event data, export audit logs, and manage event lifecycles.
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
