import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  FileDown,
  Edit3,
  Trash2,
  Eye,
  ArrowUpDown,
  ShoppingBag,
  AlertCircle,
  CheckCircle2,
  Tag,
  FileSpreadsheet,
  Loader2,
  Download,
  ExternalLink,
  Info,
  X
} from 'lucide-react';
import AdminHeader from '../../components/AdminHeader/AdminHeader';
import OrderEditModal from './OrderEditModal';
import OrderDetailsModal from './OrderDetailsModal';
import OrderReceipt from '../../components/OrderReceipt/OrderReceipt';
import WhatsAppIcon from '../../components/Icons/WhatsAppIcon';
import Modal from '../../components/Modal/Modal';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import { subscribeToOrders, updateOrderStatus, deleteOrder } from '../../services/orderService';
import { subscribeToCakes } from '../../services/cakeService';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import {
  formatDateTime,
  exportOrdersToCSV,
  downloadOrderStickersPDF,
  downloadCakeCountPDF
} from '../../utils/exportUtils';
import {
  normalizeWhatsAppPhone,
  shareOrderViaWhatsApp,
  downloadReceiptImage,
  canShareReceiptFileSync,
  closeReservedWindow
} from '../../utils/whatsappShare';
import { useToast } from '../../context/ToastContext';
import styles from './OrderManagement.module.css';

export default function OrderManagement() {
  const [orders, setOrders] = useState([]);
  const [availableCakes, setAvailableCakes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');

  const [editingOrder, setEditingOrder] = useState(null);
  const [viewingReceiptOrder, setViewingReceiptOrder] = useState(null);
  const [deletingOrder, setDeletingOrder] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [sharingOrder, setSharingOrder] = useState(null);
  const [sharingOrderId, setSharingOrderId] = useState(null);
  const [shareNotice, setShareNotice] = useState(null);
  const hiddenReceiptRef = useRef(null);
  const pendingPopupRef = useRef(null);

  const toast = useToast();

  useEffect(() => {
    const unsubOrders = subscribeToOrders((data) => {
      setOrders(data);
      setLoading(false);
    });

    const unsubCakes = subscribeToCakes((data) => {
      setAvailableCakes(data);
    }, false);

    return () => {
      unsubOrders();
      unsubCakes();
    };
  }, []);

  useEffect(() => {
    if (!sharingOrder) return undefined;

    let isCancelled = false;
    const targetOrder = sharingOrder;

    const executeShare = async () => {
      try {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        );

        if (isCancelled || !hiddenReceiptRef.current) return;

        const rawPhone =
          targetOrder.mobileNumber || targetOrder.phone || targetOrder.mobile || '';

        const result = await shareOrderViaWhatsApp({
          element: hiddenReceiptRef.current,
          order: targetOrder,
          tokenNumber: targetOrder.tokenNumber,
          targetPhone: rawPhone,
          requireValidPhone: true,
          reservedWindow: pendingPopupRef.current,
        });
        pendingPopupRef.current = null;

        if (isCancelled) return;

        const tokenFormatted = formatTokenNumber(targetOrder.tokenNumber);

        if (result.status === 'invalid_phone') {
          toast.error(`Cannot share ${tokenFormatted}: ${result.error}`);
        } else if (result.status === 'shared') {
          setShareNotice({
            mode: 'shared',
            tokenFormatted,
            customerName: targetOrder.customerName,
            phone: result.phone,
            fileName: result.fileName,
            blob: result.blob,
            whatsappUrl: result.whatsappUrl,
          });
          toast.info(
            `Share sheet opened for ${tokenFormatted} (${targetOrder.customerName}).`
          );
        } else if (result.status === 'cancelled') {
          toast.info(`WhatsApp sharing cancelled for ${tokenFormatted}.`);
        } else if (result.status === 'fallback') {
          setShareNotice({
            mode: 'fallback',
            tokenFormatted,
            customerName: targetOrder.customerName,
            phone: result.phone,
            fileName: result.fileName,
            blob: result.blob,
            whatsappUrl: result.whatsappUrl,
            popupBlocked: result.popupBlocked,
            copiedToClipboard: result.copiedToClipboard,
          });
          toast.info(
            result.copiedToClipboard
              ? `Receipt image for ${tokenFormatted} downloaded & copied to clipboard. Paste or attach it in ${targetOrder.customerName}'s WhatsApp chat.`
              : `Receipt image for ${tokenFormatted} downloaded. Attach it manually in ${targetOrder.customerName}'s WhatsApp chat.`,
            6000
          );
        }
      } catch (err) {
        closeReservedWindow(pendingPopupRef.current);
        pendingPopupRef.current = null;
        if (!isCancelled) {
          console.error('Admin WhatsApp share error:', err);
          toast.error(
            err?.message || 'Failed to prepare receipt image for WhatsApp sharing.'
          );
        }
      } finally {
        closeReservedWindow(pendingPopupRef.current);
        pendingPopupRef.current = null;
        if (!isCancelled) {
          setSharingOrder(null);
          setSharingOrderId(null);
        }
      }
    };

    executeShare();

    return () => {
      isCancelled = true;
      closeReservedWindow(pendingPopupRef.current);
      pendingPopupRef.current = null;
    };
  }, [sharingOrder, toast]);

  const handleShareOrderWhatsApp = (order) => {
    if (sharingOrderId) return;

    const orderId = order.id || order.orderId;
    const rawPhone = order.mobileNumber || order.phone || order.mobile || '';
    const phoneCheck = normalizeWhatsAppPhone(rawPhone);

    if (!phoneCheck.isValid) {
      toast.error(
        `Cannot share ${formatTokenNumber(order.tokenNumber)}: ${phoneCheck.error}`
      );
      return;
    }

    // Reserve tab synchronously on click so desktop wa.me/<phone> never gets popup-blocked
    pendingPopupRef.current = canShareReceiptFileSync()
      ? null
      : window.open('about:blank', '_blank');

    setShareNotice(null);
    setSharingOrderId(orderId);
    setSharingOrder(order);
  };

  const filteredOrders = useMemo(() => {
    let result = [...orders];

    if (statusFilter !== 'all') {
      result = result.filter((o) => (o.status || 'active').toLowerCase() === statusFilter.toLowerCase());
    }

    if (dateFilter === 'today') {
      const now = new Date();
      const todayStr = now.toDateString();
      result = result.filter((o) => {
        const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || 0);
        return orderDate.toDateString() === todayStr;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((o) => {
        const tokenFormatted = formatTokenNumber(o.tokenNumber).toLowerCase();
        const tokenRaw = String(o.tokenNumber ?? '').toLowerCase();
        const name = (o.customerName || '').toLowerCase();
        const mobile = (o.mobileNumber || '').toLowerCase();
        const remarks = (o.remarks || '').toLowerCase();

        return (
          tokenFormatted.includes(q) ||
          tokenRaw.includes(q) ||
          name.includes(q) ||
          mobile.includes(q) ||
          remarks.includes(q)
        );
      });
    }

    result.sort((a, b) => {
      const tokenA = Number(a.tokenNumber) || 0;
      const tokenB = Number(b.tokenNumber) || 0;
      return sortOrder === 'newest' ? tokenB - tokenA : tokenA - tokenB;
    });

    return result;
  }, [orders, statusFilter, dateFilter, searchQuery, sortOrder]);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await updateOrderStatus(orderId, newStatus);
      toast.success(`Order status changed to "${newStatus}"`);
    } catch (err) {
      toast.error('Failed to update status: ' + err.message);
    }
  };

  const handleConfirmCancelDelete = async (softDelete = true) => {
    if (!deletingOrder) return;
    setIsDeleting(true);
    try {
      const orderId = deletingOrder.id || deletingOrder.orderId;
      await deleteOrder(orderId, softDelete);
      toast.success(
        softDelete
          ? `Order ${formatTokenNumber(deletingOrder.tokenNumber)} cancelled and archived.`
          : `Order ${formatTokenNumber(deletingOrder.tokenNumber)} permanently deleted.`
      );
      setDeletingOrder(null);
    } catch (err) {
      toast.error('Operation failed: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = () => {
    exportOrdersToCSV(
      filteredOrders,
      `st_marys_orders_${new Date().toISOString().slice(0, 10)}.csv`,
      availableCakes
    );
    toast.success(`Exported ${filteredOrders.length} orders to CSV.`);
  };

  const handleDownloadStickers = () => {
    try {
      const count = downloadOrderStickersPDF(filteredOrders);
      toast.success(`Generated 3-column A4 sticker sheet for ${count} order(s).`);
    } catch (err) {
      toast.warning(err.message || 'No printable orders available.');
    }
  };

  const handleDownloadCakeCount = () => {
    try {
      const { totalCount } = downloadCakeCountPDF(filteredOrders, availableCakes);
      toast.success(`Downloaded Cake Count PDF (Total Count: ${totalCount} cakes).`);
    } catch (err) {
      toast.error('Failed to generate cake count PDF: ' + err.message);
    }
  };

  return (
    <div className={styles.adminPage}>
      <AdminHeader />

      <main className={`container-admin ${styles.mainContent}`}>

        <div className={styles.topHeader}>
          <div>
            <h1 className={styles.pageTitle}>Order Management</h1>
            <p className={styles.pageSubtitle}>
              Search, view receipts, adjust cake quantities, and process festival customer orders.
            </p>
          </div>

          <div className={styles.topActions}>
            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleDownloadStickers}
              disabled={filteredOrders.length === 0}
              title="Download 3-column A4 packing stickers PDF for all active/completed orders"
            >
              <Tag size={16} />
              <span>Download Stickers (PDF)</span>
            </button>

            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleDownloadCakeCount}
              disabled={orders.length === 0}
              title="Download Excel-style Cake Count summary PDF with Total Count"
            >
              <FileSpreadsheet size={16} />
              <span>Cake Count (PDF)</span>
            </button>

            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleExport}
              disabled={filteredOrders.length === 0}
              title="Export CSV with every cake name as a column heading"
            >
              <FileDown size={16} />
              <span>Export {filteredOrders.length} Orders (CSV)</span>
            </button>
          </div>
        </div>

        <div className={styles.toolbarCard}>
          <div className={styles.searchBox}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search by Token (e.g. #001, 1), Name, Mobile, or Remarks..."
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
                <option value="all">All Statuses ({orders.length})</option>
                <option value="active">Active / Pending</option>
                <option value="completed">Completed / Picked Up</option>
                <option value="cancelled">Cancelled / Archived</option>
              </select>
            </div>

            {/* Date Filter */}
            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>Date:</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className={styles.select}
              >
                <option value="all">All Dates</option>
                <option value="today">Today Only</option>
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
                <span>{sortOrder === 'newest' ? 'Newest Tokens First' : 'Oldest (Token 1 First)'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Orders Table */}
        {shareNotice && (
          <div className={styles.shareNoticeBanner} role="status">
            <div className={styles.shareNoticeContent}>
              <Info size={16} className={styles.shareNoticeIcon} />
              <div className={styles.shareNoticeText}>
                {shareNotice.mode === 'fallback' ? (
                  <span>
                    Receipt image <strong>{shareNotice.fileName}</strong> for{' '}
                    <strong>{shareNotice.tokenFormatted}</strong> ({shareNotice.customerName},{' '}
                    {shareNotice.phone}) has been downloaded
                    {shareNotice.copiedToClipboard ? ' and copied to clipboard' : ''}. WhatsApp{' '}
                    <code>wa.me</code> links only prefill text, so please{' '}
                    {shareNotice.copiedToClipboard ? 'paste (Ctrl+V) or ' : ''}attach the
                    downloaded receipt image manually in the opened chat.
                  </span>
                ) : (
                  <span>
                    Share sheet opened for <strong>{shareNotice.tokenFormatted}</strong> (
                    {shareNotice.customerName}, {shareNotice.phone}). If your share sheet does
                    not target the customer directly, you can download the receipt and open their
                    WhatsApp chat below.
                  </span>
                )}
              </div>
              <button
                type="button"
                className={styles.shareNoticeClose}
                onClick={() => setShareNotice(null)}
                aria-label="Dismiss WhatsApp share notice"
              >
                <X size={15} />
              </button>
            </div>
            <div className={styles.shareNoticeActions}>
              <a
                href={shareNotice.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.shareNoticeWhatsappLink}
              >
                <ExternalLink size={14} />
                <span>Open {shareNotice.customerName}'s WhatsApp Chat</span>
              </a>
              <button
                type="button"
                className={styles.shareNoticeDownloadBtn}
                onClick={() => downloadReceiptImage(shareNotice.blob, shareNotice.fileName)}
              >
                <Download size={14} />
                <span>Download Receipt PNG</span>
              </button>
            </div>
          </div>
        )}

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
                {searchQuery || statusFilter !== 'all' || dateFilter !== 'all'
                  ? 'Try clearing your search query or setting the status filter to "All Statuses".'
                  : 'No customer orders have been placed yet.'}
              </p>
              {(searchQuery || statusFilter !== 'all' || dateFilter !== 'all') && (
                <button
                  type="button"
                  className={styles.resetBtn}
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setDateFilter('all');
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className={styles.tableResponsive}>
              <div className={styles.mobileScrollHint}>
                <span>⇄ Swipe horizontally to view all order details & actions</span>
              </div>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Token #</th>
                    <th>Customer Name</th>
                    <th>Mobile Number</th>
                    <th>Ordered Cakes</th>
                    <th>Items</th>
                    <th>Grand Total</th>
                    <th>Timestamp</th>
                    <th>Status</th>
                    <th>Counter Remarks</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => {
                    const orderId = order.id || order.orderId;
                    const itemsSummary = (order.items || [])
                      .map((i) => `${i.cakeNameSnapshot || i.name} (${i.weightSnapshot || i.weight}${i.weightUnitSnapshot || i.weightUnit || 'g'} × ${i.quantity})`)
                      .join(', ');

                    return (
                      <tr key={orderId} className={order.status === 'cancelled' ? styles.rowCancelled : ''}>
                        {/* Token # */}
                        <td>
                          <span className={styles.tokenTag}>
                            {formatTokenNumber(order.tokenNumber)}
                          </span>
                        </td>

                        {/* Customer */}
                        <td>
                          <div className={styles.customerCol}>
                            <strong className={styles.customerName}>{order.customerName}</strong>
                            {order.notes && (
                              <span className={styles.notesSnippet} title={order.notes}>
                                Note: {order.notes}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Mobile */}
                        <td>
                          <a href={`tel:${order.mobileNumber}`} className={styles.mobileLink}>
                            {order.mobileNumber}
                          </a>
                        </td>

                        {/* Ordered Cakes Summary */}
                        <td>
                          <span className={styles.itemsSummaryText} title={itemsSummary}>
                            {itemsSummary}
                          </span>
                        </td>

                        {/* Items count */}
                        <td>
                          <span className={styles.itemsCountBadge}>{order.totalItems}</span>
                        </td>

                        {/* Grand Total */}
                        <td>
                          <strong className={styles.totalAmountText}>
                            {formatCurrency(order.totalAmount)}
                          </strong>
                        </td>

                        {/* Date & Time */}
                        <td>
                          <span className={styles.dateText}>
                            {formatDateTime(order.createdAt)}
                          </span>
                        </td>

                        {/* Status Select / Counter Completion Badge */}
                        <td>
                          {(order.status || '').toLowerCase() === 'completed' ? (
                            <span
                              className={styles.completedReadonlyBadge}
                              title={`Marked collected via Counter Portal${order.counterNumber ? ` (Counter ${order.counterNumber})` : ''}${order.paymentMode ? ` • ${order.paymentMode.toUpperCase()}` : ''}`}
                            >
                              <CheckCircle2 size={13} />
                              <span>
                                Completed{order.counterNumber ? ` (C${order.counterNumber})` : ''}
                              </span>
                            </span>
                          ) : (
                            <select
                              value={order.status || 'active'}
                              onChange={(e) => handleStatusChange(orderId, e.target.value)}
                              className={`${styles.statusSelect} ${styles[`status_${order.status || 'active'}`]}`}
                            >
                              <option value="active">Active</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          )}
                        </td>

                        {/* Counter Remarks */}
                        <td>
                          {order.remarks ? (
                            <span className={styles.remarksBadgeText} title={order.remarks}>
                              {order.remarks}
                            </span>
                          ) : (
                            <span className={styles.remarksEmpty}>—</span>
                          )}
                        </td>

                        <td>
                          <div className={styles.actionsGroup}>
                            <button
                              type="button"
                              className={styles.whatsappActionBtn}
                              onClick={() => handleShareOrderWhatsApp(order)}
                              disabled={Boolean(sharingOrderId)}
                              title={`Share receipt on WhatsApp with ${order.customerName}`}
                              aria-label={`Share receipt on WhatsApp for token ${formatTokenNumber(order.tokenNumber)}`}
                            >
                              {sharingOrderId === orderId ? (
                                <Loader2 size={15} className={styles.spinIcon} />
                              ) : (
                                <WhatsAppIcon size={15} />
                              )}
                            </button>

                            <button
                              type="button"
                              className={styles.viewBtn}
                              onClick={() => setViewingReceiptOrder(order)}
                              title="View & Print Order Receipt"
                            >
                              <Eye size={15} />
                            </button>

                            <button
                              type="button"
                              className={styles.editBtn}
                              onClick={() => setEditingOrder(order)}
                              title="Edit Customer, Quantities, and Line Items"
                            >
                              <Edit3 size={15} />
                            </button>

                            <button
                              type="button"
                              className={styles.deleteActionBtn}
                              onClick={() => setDeletingOrder(order)}
                              title="Cancel or Delete Order"
                              aria-label="Cancel or Delete Order"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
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

      {editingOrder && (
        <OrderEditModal
          isOpen={Boolean(editingOrder)}
          onClose={() => setEditingOrder(null)}
          order={editingOrder}
          availableCakes={availableCakes}
          onOrderUpdated={() => toast.success('Order changes saved.')}
        />
      )}

      {/* View Receipt Modal */}
      {viewingReceiptOrder && (
        <OrderDetailsModal
          isOpen={Boolean(viewingReceiptOrder)}
          onClose={() => setViewingReceiptOrder(null)}
          order={viewingReceiptOrder}
        />
      )}

      {/* Off-screen receipt renderer for individual order PNG capture */}
      {sharingOrder && (
        <div className={styles.offscreenReceiptHost} aria-hidden="true">
          <OrderReceipt
            key={sharingOrder.id || sharingOrder.orderId}
            ref={hiddenReceiptRef}
            order={sharingOrder}
            tokenNumber={sharingOrder.tokenNumber}
            printView
          />
        </div>
      )}

      <Modal
        isOpen={Boolean(deletingOrder)}
        onClose={() => setDeletingOrder(null)}
        title={`Cancel Order: Token ${formatTokenNumber(deletingOrder?.tokenNumber)}`}
        variant="danger"
        maxWidth="500px"
      >
        <div className={styles.deleteDialog}>
          <div className={styles.deleteDialogIcon}>
            <AlertCircle size={32} />
          </div>
          <h3 className={styles.deleteDialogTitle}>
            Cancel or Deactivate Order?
          </h3>
          <p className={styles.deleteDialogDesc}>
            Customer: <strong>{deletingOrder?.customerName}</strong> ({formatCurrency(deletingOrder?.totalAmount)})
            <br />
            <strong>Soft Deletion (Recommended):</strong> Marks order as 'Cancelled', removing it from active totals while preserving audit history.
            <br />
            Assigned token number <strong>{formatTokenNumber(deletingOrder?.tokenNumber)}</strong> will never be reused.
          </p>

          <div className={styles.dialogActions}>
            <button
              type="button"
              className={styles.dialogCancelBtn}
              onClick={() => setDeletingOrder(null)}
              disabled={isDeleting}
            >
              Keep Order
            </button>
            <button
              type="button"
              className={styles.dialogSoftDeleteBtn}
              onClick={() => handleConfirmCancelDelete(true)}
              disabled={isDeleting}
            >
              {isDeleting ? 'Updating...' : 'Cancel Order'}
            </button>
            <button
              type="button"
              className={styles.dialogHardDeleteBtn}
              onClick={() => handleConfirmCancelDelete(false)}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
