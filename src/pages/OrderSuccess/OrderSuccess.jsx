import React, { useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { CheckCircle2, Printer, Home } from 'lucide-react';
import OrderReceipt from '../../components/OrderReceipt/OrderReceipt';
import WhatsAppIcon from '../../components/Icons/WhatsAppIcon';
import { openWhatsAppTextShare } from '../../utils/whatsappShare';
import styles from './OrderSuccess.module.css';

export default function OrderSuccess() {
  const location = useLocation();
  const order = location.state?.order;
  const tokenNumber = location.state?.tokenNumber;

  useEffect(() => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#9a3412', '#c2410c', '#f59e0b', '#10b981', '#ffffff'],
      });
    } catch {
      // Confetti fallback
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

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    openWhatsAppTextShare({
      order,
      tokenNumber,
      targetPhone: order.mobileNumber || order.phone || order.mobile || '',
      requireValidPhone: false,
    });
  };

  return (
    <div className={styles.page}>
      <div className={`container ${styles.container}`}>
        {/* Success Card (Printable Receipt) */}
        <OrderReceipt
          order={order}
          tokenNumber={tokenNumber}
          id="printable-receipt"
        />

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

          <button
            type="button"
            className={styles.whatsappBtn}
            onClick={handleShareWhatsApp}
            title="Share order details on WhatsApp"
          >
            <WhatsAppIcon size={16} />
            <span>Share on WhatsApp</span>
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
