import React, { useState } from 'react';
import {
  CheckCircle2,
  Smartphone,
  Banknote,
  AlertCircle
} from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import styles from './CounterPortal.module.css';

export default function CollectOrderModal({
  isOpen,
  onClose,
  order,
  counterNumber,
  onConfirm
}) {
  const [paymentMode, setPaymentMode] = useState('gpay');
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!order) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!paymentMode) {
      setError('Please select a payment mode (GPay or Cash).');
      return;
    }

    setIsSubmitting(true);
    try {
      await onConfirm({
        orderId: order.id || order.orderId,
        counterNumber,
        paymentMode,
        remarks: remarks.trim()
      });
      onClose();
    } catch (err) {
      console.error('Error confirming collection:', err);
      setError(err.message || 'Failed to complete order collection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const items = order.items || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Fulfill Order: Token ${formatTokenNumber(order.tokenNumber)}`}
      maxWidth="520px"
    >
      <form onSubmit={handleSubmit} className={styles.modalForm}>
        {/* Token & Counter Header Banner */}
        <div className={styles.collectBanner}>
          <div className={styles.collectBannerLeft}>
            <span className={styles.bannerTokenLabel}>TOKEN NUMBER</span>
            <span className={styles.bannerTokenNumber}>
              {formatTokenNumber(order.tokenNumber)}
            </span>
          </div>
          <div className={styles.collectBannerRight}>
            <span className={styles.bannerCounterTag}>COLLECTING FROM</span>
            <strong className={styles.bannerCounterName}>
              Counter {counterNumber}
            </strong>
          </div>
        </div>

        {error && (
          <div className={styles.formAlert}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Customer Info Box */}
        <div className={styles.customerBox}>
          <div className={styles.customerInfoRow}>
            <span className={styles.boxLabel}>Customer:</span>
            <strong className={styles.customerNameText}>{order.customerName}</strong>
          </div>
          <div className={styles.customerInfoRow}>
            <span className={styles.boxLabel}>Mobile:</span>
            <a href={`tel:${order.mobileNumber}`} className={styles.mobileLink}>
              {order.mobileNumber}
            </a>
          </div>
          {order.notes && (
            <div className={styles.customerInfoRow}>
              <span className={styles.boxLabel}>Customer Note:</span>
              <span className={styles.customerNotes}>{order.notes}</span>
            </div>
          )}
        </div>

        {/* Ordered Cakes List */}
        <div className={styles.itemsSummaryBox}>
          <span className={styles.boxLabel}>Items to Hand Over:</span>
          <div className={styles.itemsList}>
            {items.map((item, idx) => (
              <div key={idx} className={styles.itemRow}>
                <div className={styles.itemLeft}>
                  <strong className={styles.itemName}>
                    {item.cakeNameSnapshot || item.name}
                  </strong>
                  <span className={styles.itemWeight}>
                    {item.weightSnapshot || item.weight}{item.weightUnitSnapshot || item.weightUnit || 'g'}
                  </span>
                </div>
                <div className={styles.itemRight}>
                  <span className={styles.itemQty}>Qty: {item.quantity}</span>
                  <strong className={styles.itemPrice}>
                    {formatCurrency(item.subtotal || (item.price * item.quantity))}
                  </strong>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.totalRow}>
            <span>Grand Total Due:</span>
            <strong className={styles.totalAmount}>
              {formatCurrency(order.totalAmount)}
            </strong>
          </div>
        </div>

        {/* Payment Mode Selection (Radio) */}
        <div className={styles.formGroup}>
          <label className={styles.formLabel}>
            Select Payment Mode: <span className={styles.required}>*</span>
          </label>
          <div className={styles.paymentRadioGroup}>
            <label
              className={`${styles.paymentRadioCard} ${paymentMode === 'gpay' ? styles.paymentSelected : ''}`}
            >
              <input
                type="radio"
                name="paymentMode"
                value="gpay"
                checked={paymentMode === 'gpay'}
                onChange={() => setPaymentMode('gpay')}
                className={styles.radioHidden}
                disabled={isSubmitting}
              />
              <div className={styles.radioIconBadgeGpay}>
                <Smartphone size={20} />
              </div>
              <div className={styles.radioText}>
                <strong>GPay / UPI Online</strong>
                <span>Scanned QR / Digital Transfer</span>
              </div>
            </label>

            <label
              className={`${styles.paymentRadioCard} ${paymentMode === 'cash' ? styles.paymentSelected : ''}`}
            >
              <input
                type="radio"
                name="paymentMode"
                value="cash"
                checked={paymentMode === 'cash'}
                onChange={() => setPaymentMode('cash')}
                className={styles.radioHidden}
                disabled={isSubmitting}
              />
              <div className={styles.radioIconBadgeCash}>
                <Banknote size={20} />
              </div>
              <div className={styles.radioText}>
                <strong>Cash Payment</strong>
                <span>Physical Cash Collected</span>
              </div>
            </label>
          </div>
        </div>

        {/* Remarks Input */}
        <div className={styles.formGroup}>
          <label htmlFor="counterRemarks" className={styles.formLabel}>
            Counter Remarks / Notes (Optional):
          </label>
          <input
            id="counterRemarks"
            type="text"
            placeholder="e.g. Paid via GPay, handed box to customer brother..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            className={styles.input}
            disabled={isSubmitting}
          />
        </div>

        {/* Modal Actions */}
        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={styles.confirmBtn}
            disabled={isSubmitting}
          >
            <CheckCircle2 size={18} />
            <span>{isSubmitting ? 'Confirming...' : 'Mark Collected & Complete'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
