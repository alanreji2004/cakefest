import React, { useState, useEffect, useMemo } from 'react';
import { Search, ArrowUpDown, ShoppingBag } from 'lucide-react';
import AdminHeader from '../../components/AdminHeader/AdminHeader';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import WhatsAppIcon from '../../components/Icons/WhatsAppIcon';
import { subscribeToOrders } from '../../services/orderService';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { openWhatsAppTextShare } from '../../utils/whatsappShare';
import { useToast } from '../../context/ToastContext';
import styles from './SendMessage.module.css';

export default function SendMessage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const toast = useToast();

  useEffect(() => {
    const unsubscribe = subscribeToOrders(
      (data) => {
        setOrders(data);
        setLoading(false);
      },
      {},
      (err) => {
        toast.error('Failed to load orders: ' + (err?.message || 'Unknown error'));
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [toast]);

  const filteredOrders = useMemo(() => {
    let result = [...orders];

    if (statusFilter !== 'all') {
      result = result.filter(
        (o) => (o.status || 'active').toLowerCase() === statusFilter.toLowerCase()
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((o) => {
        const tokenFormatted = formatTokenNumber(o.tokenNumber).toLowerCase();
        const tokenRaw = String(o.tokenNumber ?? '').toLowerCase();
        const name = (o.customerName || '').toLowerCase();
        const mobile = (o.mobileNumber || '').toLowerCase();
        return (
          tokenFormatted.includes(q) ||
          tokenRaw.includes(q) ||
          name.includes(q) ||
          mobile.includes(q)
        );
      });
    }

    result.sort((a, b) => {
      const tokenA = Number(a.tokenNumber) || 0;
      const tokenB = Number(b.tokenNumber) || 0;
      return sortOrder === 'newest' ? tokenB - tokenA : tokenA - tokenB;
    });

    return result;
  }, [orders, statusFilter, searchQuery, sortOrder]);

  const handleSendWhatsApp = (order) => {
    const result = openWhatsAppTextShare({
      order,
      tokenNumber: order.tokenNumber,
      targetPhone: order.mobileNumber || order.phone || order.mobile || '',
      requireValidPhone: true,
    });

    if (!result.ok) {
      toast.error(
        `Cannot open WhatsApp for ${formatTokenNumber(order.tokenNumber)}: ${result.error}`
      );
    }
  };

  return (
    <div className={styles.adminPage}>
      <AdminHeader />

      <main className={`container-admin ${styles.mainContent}`}>
        <div className={styles.topHeader}>
          <div>
            <h1 className={styles.pageTitle}>Send WhatsApp Messages</h1>
            <p className={styles.pageSubtitle}>
              Live customer orders synced in real time. Click Send WhatsApp to open a pre-filled chat directly with the customer.
            </p>
          </div>
        </div>

        <div className={styles.toolbarCard}>
          <div className={styles.searchBox}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search by Order # (e.g. #001, 1), Name, or Phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => setSearchQuery('')}
              >
                Clear
              </button>
            )}
          </div>

          <div className={styles.filterControls}>
            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={styles.select}
              >
                <option value="all">All Orders ({orders.length})</option>
                <option value="active">Active / Pending</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>Sort:</span>
              <button
                type="button"
                className={styles.sortToggleBtn}
                onClick={() => setSortOrder(sortOrder === 'newest' ? 'oldest' : 'newest')}
                title="Toggle Sort Order"
              >
                <ArrowUpDown size={15} />
                <span>{sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className={styles.tableCard}>
          {loading ? (
            <div className={styles.loadingWrapper}>
              <LoadingSpinner message="Loading live orders from Firestore..." size="large" />
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className={styles.emptyState}>
              <ShoppingBag size={48} className={styles.emptyIcon} />
              <h3 className={styles.emptyTitle}>No orders match your filters</h3>
              <p className={styles.emptyDesc}>
                {searchQuery || statusFilter !== 'all'
                  ? 'Try clearing your search query or switching the status filter.'
                  : 'No customer orders have been placed yet.'}
              </p>
              {(searchQuery || statusFilter !== 'all') && (
                <button
                  type="button"
                  className={styles.resetBtn}
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className={styles.tableResponsive}>
              <div className={styles.mobileScrollHint}>
                <span>⇄ Swipe horizontally to view all columns & Send WhatsApp button</span>
              </div>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Name</th>
                    <th>Phone Number</th>
                    <th>Cakes</th>
                    <th>Total Cost</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => {
                    const orderId = order.id || order.orderId;
                    const cakesText = (order.items || [])
                      .map(
                        (i) =>
                          `${i.cakeNameSnapshot || i.name} (${i.weightSnapshot ?? i.weight}${i.weightUnitSnapshot || i.weightUnit || 'g'} × ${i.quantity})`
                      )
                      .join(', ');

                    return (
                      <tr
                        key={orderId}
                        className={order.status === 'cancelled' ? styles.rowCancelled : ''}
                      >
                        <td>
                          <span className={styles.tokenTag}>
                            {formatTokenNumber(order.tokenNumber)}
                          </span>
                        </td>

                        <td>
                          <strong className={styles.customerName}>{order.customerName}</strong>
                        </td>

                        <td>
                          <a href={`tel:${order.mobileNumber}`} className={styles.mobileLink}>
                            {order.mobileNumber || '—'}
                          </a>
                        </td>

                        <td>
                          <span className={styles.cakesListText} title={cakesText}>
                            {cakesText || '—'}
                          </span>
                        </td>

                        <td>
                          <strong className={styles.totalAmountText}>
                            {formatCurrency(order.totalAmount, true)}
                          </strong>
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className={styles.sendWhatsappBtn}
                            onClick={() => handleSendWhatsApp(order)}
                            title={`Send WhatsApp message to ${order.customerName}`}
                          >
                            <WhatsAppIcon size={16} />
                            <span>Send WhatsApp</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
