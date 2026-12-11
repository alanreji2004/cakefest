import React, { forwardRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { formatDateTime } from '../../utils/exportUtils';
import styles from './OrderReceipt.module.css';

/**
 * Printable and image-capturable Cake Fest order receipt card.
 * Preserves the exact layout, typography, spacing, and information of the original receipt.
 */
const OrderReceipt = forwardRef(function OrderReceipt({ order, tokenNumber, id, printView = false }, ref) {
  if (!order) return null;

  const formattedToken = formatTokenNumber(tokenNumber !== undefined ? tokenNumber : order.tokenNumber);
  const orderDate = formatDateTime(order.createdAt);
  const totalItems =
    order.totalItems !== undefined && order.totalItems !== null
      ? order.totalItems
      : (order.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  return (
    <div
      ref={ref}
      className={`${styles.receiptCard} ${printView ? styles.printReceipt : ''}`}
      id={id}
    >
      {/* Top Banner */}
      <div className={styles.topStatus}>
        <div className={styles.checkBadge}>
          <CheckCircle2 size={28} />
        </div>
        <span className={styles.confirmationHeader}>YOUR ORDER IS CONFIRMED</span>
        <p className={styles.orgHeader}>St. Mary's Youth Association Kundara</p>
      </div>

      <div className={styles.tokenBox}>
        <span className={styles.tokenLabel}>ORDER NUMBER</span>
        <div className={styles.tokenNumberWrapper}>
          <span className={styles.tokenBadge}>{formattedToken}</span>
        </div>
        <span className={styles.tokenNote}>
          Please present this number at the pickup counter.
        </span>
      </div>

      {/* Customer & Order Summary Details */}
      <div className={styles.detailsGrid}>
        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>Customer Name</span>
          <strong className={styles.detailValue}>{order.customerName}</strong>
        </div>

        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>Mobile Number</span>
          <strong className={styles.detailValue}>{order.mobileNumber}</strong>
        </div>

        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>Order Date & Time</span>
          <strong className={styles.detailValue}>{orderDate}</strong>
        </div>

        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>Total Items</span>
          <strong className={styles.detailValue}>{totalItems} Cake{totalItems > 1 ? 's' : ''}</strong>
        </div>
      </div>

      <div className={styles.itemsSection}>
        <h3 className={styles.itemsTitle}>Ordered Cakes</h3>
        <div className={styles.itemsTable}>
          {order.items?.map((item, idx) => (
            <div key={idx} className={styles.itemRow}>
              <div className={styles.itemNameCol}>
                <span className={styles.itemNameText}>
                  {item.cakeNameSnapshot || item.name}
                </span>
                <span className={styles.itemWeightText}>
                  {item.weightSnapshot || item.weight}{item.weightUnitSnapshot || item.weightUnit || 'g'}
                </span>
              </div>
              <div className={styles.itemQtyCol}>
                Qty: {item.quantity}
              </div>
              <div className={styles.itemSubtotalCol}>
                {formatCurrency(item.subtotal || (item.priceSnapshot || item.price) * item.quantity)}
              </div>
            </div>
          ))}
        </div>

        <div className={styles.totalRow}>
          <span className={styles.totalLabel}>Total Amount:</span>
          <span className={styles.totalAmount}>{formatCurrency(order.totalAmount, true)}</span>
        </div>
      </div>

      <div className={styles.pickupBox}>
        <p className={styles.pickupNote}>
          Kindly make payment via UPI or Cash at the counter upon collecting your cakes.
        </p>
      </div>
    </div>
  );
});

export default OrderReceipt;
