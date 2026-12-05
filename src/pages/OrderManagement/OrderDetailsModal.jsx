import React from 'react';
import { Printer } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { formatDateTime } from '../../utils/exportUtils';
import styles from './OrderManagement.module.css';

export default function OrderDetailsModal({ isOpen, onClose, order }) {
  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Order Receipt: Token ${formatTokenNumber(order.tokenNumber)}`}
      maxWidth="560px"
    >
      <div className={styles.receiptModalBody} id="admin-receipt-print">
        <div className={styles.receiptTop}>
          <div className={styles.receiptLogoBadge}>
            <span>✟</span>
          </div>
          <h2 className={styles.receiptOrg}>St. Mary's Youth Association Kundara</h2>
          <span className={styles.receiptFest}>St. Mary's Cake Fest Official Receipt</span>
        </div>

        <div className={styles.tokenReceiptBanner}>
          <span className={styles.tokenReceiptLabel}>ASSIGNED TOKEN NUMBER</span>
          <strong className={styles.tokenReceiptNumber}>{formatTokenNumber(order.tokenNumber)}</strong>
          <span className={`badge ${
            order.status === 'completed'
              ? 'badge-success'
              : order.status === 'cancelled'
              ? 'badge-danger'
              : 'badge-warning'
          }`}>
            Status: {order.status || 'active'}
          </span>
        </div>

        <div className={styles.receiptMetaGrid}>
          <div>
            <span className={styles.metaLabel}>Customer Name</span>
            <strong className={styles.metaVal}>{order.customerName}</strong>
          </div>
          <div>
            <span className={styles.metaLabel}>Mobile Number</span>
            <strong className={styles.metaVal}>{order.mobileNumber}</strong>
          </div>
          <div>
            <span className={styles.metaLabel}>Order Timestamp</span>
            <strong className={styles.metaVal}>{formatDateTime(order.createdAt)}</strong>
          </div>
          <div>
            <span className={styles.metaLabel}>Last Modified</span>
            <strong className={styles.metaVal}>{formatDateTime(order.updatedAt || order.createdAt)}</strong>
          </div>
          {order.counterNumber && (
            <div>
              <span className={styles.metaLabel}>Fulfillment Counter</span>
              <strong className={styles.metaVal}>Counter {order.counterNumber}</strong>
            </div>
          )}
          {order.paymentMode && (
            <div>
              <span className={styles.metaLabel}>Payment Mode</span>
              <strong className={styles.metaVal}>{order.paymentMode.toUpperCase()}</strong>
            </div>
          )}
        </div>

        {/* Items */}
        <div className={styles.receiptItemsSection}>
          <h4 className={styles.receiptItemsTitle}>Items Breakdown</h4>
          <div className={styles.receiptItemsList}>
            {(order.items || []).map((item, idx) => (
              <div key={idx} className={styles.receiptItemRow}>
                <div>
                  <strong>{item.cakeNameSnapshot || item.name}</strong>
                  <span className={styles.receiptItemWeight}>
                    {' '}({item.weightSnapshot || item.weight}{item.weightUnitSnapshot || item.weightUnit || 'g'})
                  </span>
                </div>
                <div>
                  {formatCurrency(item.priceSnapshot || item.price)} × {item.quantity} = {' '}
                  <strong>{formatCurrency(item.subtotal || (item.priceSnapshot || item.price) * item.quantity)}</strong>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.receiptTotalRow}>
            <span>Grand Total:</span>
            <strong className={styles.receiptTotalAmount}>{formatCurrency(order.totalAmount, true)}</strong>
          </div>
        </div>

        {order.notes && (
          <div className={styles.receiptNotes}>
            <strong>Customer Notes:</strong> {order.notes}
          </div>
        )}

        {order.remarks && (
          <div className={styles.counterRemarksBanner}>
            <strong>Counter Remarks{order.counterNumber ? ` (Counter ${order.counterNumber})` : ''}:</strong> {order.remarks}
          </div>
        )}

        <div className={styles.receiptActions}>
          <button type="button" className={styles.printBtn} onClick={handlePrint}>
            <Printer size={16} />
            <span>Print Receipt</span>
          </button>
          <button type="button" className={styles.closeModalBtn} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
