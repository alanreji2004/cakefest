import React, { useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { CheckCircle2, Printer, Home, MapPin } from 'lucide-react';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { formatDateTime } from '../../utils/exportUtils';
import styles from './OrderSuccess.module.css';

export default function OrderSuccess() {
  const location = useLocation();
  const navigate = useNavigate();
  const order = location.state?.order;
  const tokenNumber = location.state?.tokenNumber;

  // Trigger celebration confetti on mount
  useEffect(() => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#b45309', '#d97706', '#f59e0b', '#10b981', '#ffffff'],
      });
    } catch {
      // ignore
    }
  }, []);

  if (!order) {
    return (
      <div className={`container ${styles.fallbackContainer}`}>
        <div className={styles.fallbackCard}>
          <CheckCircle2 size={48} className={styles.fallbackIcon} />
          <h2 className={styles.fallbackTitle}>Order Confirmed</h2>
          <p className={styles.fallbackText}>
            Thank you for ordering with St. Mary's Cake Fest! Your token has been generated.
          </p>
          <Link to="/" className={styles.homeBtn}>
            <Home size={16} />
            <span>Return to Homepage</span>
          </Link>
        </div>
      </div>
    );
  }

  const formattedToken = formatTokenNumber(tokenNumber !== undefined ? tokenNumber : order.tokenNumber);
  const orderDate = formatDateTime(order.createdAt || new Date());

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className={styles.page}>
      <div className={`container ${styles.container}`}>
        {/* Success Card */}
        <div className={styles.receiptCard} id="printable-receipt">
          {/* Top Banner */}
          <div className={styles.topStatus}>
            <div className={styles.checkBadge}>
              <CheckCircle2 size={28} />
            </div>
            <span className={styles.confirmationHeader}>YOUR ORDER IS CONFIRMED</span>
            <p className={styles.orgHeader}>St. Mary's Youth Association, Kundara</p>
          </div>

          {/* Prominent Token Display */}
          <div className={styles.tokenBox}>
            <span className={styles.tokenLabel}>TOKEN NUMBER</span>
            <div className={styles.tokenNumberWrapper}>
              <span className={styles.tokenBadge}>{formattedToken}</span>
            </div>
            <span className={styles.tokenNote}>
              Please present this token number at the festival pickup counter.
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
              <strong className={styles.detailValue}>{order.totalItems} Cake{order.totalItems > 1 ? 's' : ''}</strong>
            </div>
          </div>

          {/* Ordered Cakes Breakdown */}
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

          {/* Pickup Instructions */}
          <div className={styles.pickupBox}>
            <div className={styles.pickupHeader}>
              <MapPin size={16} className={styles.pickupIcon} />
              <span>Festival Pickup Location</span>
            </div>
            <p className={styles.pickupAddress}>
              St. Mary's Orthodox Syrian Youth Association Hall, Kundara, Kollam, Kerala.
            </p>
            <p className={styles.pickupNote}>
              Kindly make payment via UPI or Cash at the counter upon collecting your freshly baked cakes.
            </p>
          </div>
        </div>

        {/* Action Buttons (Hidden when printing) */}
        <div className={styles.actionButtons}>
          <button
            type="button"
            className={styles.printBtn}
            onClick={handlePrint}
            title="Print or save order receipt"
          >
            <Printer size={16} />
            <span>Print Receipt</span>
          </button>

          <Link to="/" className={styles.homeBtn}>
            <Home size={16} />
            <span>Return to Homepage</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
