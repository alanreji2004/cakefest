import React, { useState, useEffect } from 'react';
import { Plus, Minus, Trash2, AlertCircle } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { updateOrder } from '../../services/orderService';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { validateCustomerName, validateIndianMobile } from '../../utils/validation';
import { calculateItemSubtotal, calculateGrandTotal, calculateTotalItems } from '../../utils/calculations';
import styles from './OrderManagement.module.css';

export default function OrderEditModal({
  isOpen,
  onClose,
  order,
  availableCakes = [],
  onOrderUpdated
}) {
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [status, setStatus] = useState('active');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([]);
  const [selectedCakeToAdd, setSelectedCakeToAdd] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (order) {
      setCustomerName(order.customerName || '');
      setMobileNumber(order.mobileNumber || '');
      setStatus(order.status || 'active');
      setNotes(order.notes || '');

      setItems(
        (order.items || []).map((i) => ({
          ...i,
          price: i.priceSnapshot !== undefined ? i.priceSnapshot : i.price,
          quantity: Number(i.quantity) || 1,
        }))
      );
      setSelectedCakeToAdd('');
      setErrors({});
    }
  }, [order, isOpen]);

  if (!order) return null;

  const currentTotalItems = calculateTotalItems(items);
  const currentTotalAmount = calculateGrandTotal(items);

  const handleQuantityChange = (index, delta) => {
    setItems((prev) => {
      const updated = [...prev];
      const item = updated[index];
      const newQty = item.quantity + delta;

      if (newQty <= 0) {
        return prev.filter((_, i) => i !== index);
      } else {
        updated[index] = {
          ...item,
          quantity: newQty,
          subtotal: calculateItemSubtotal(item.price, newQty),
        };
        return updated;
      }
    });
  };

  const handleRemoveItem = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddCakeToOrder = () => {
    if (!selectedCakeToAdd) return;

    const cake = availableCakes.find((c) => (c.id || c.cakeId) === selectedCakeToAdd);
    if (!cake) return;

    const cakeId = cake.id || cake.cakeId;
    const existingIndex = items.findIndex((i) => (i.cakeId || i.id) === cakeId);

    if (existingIndex > -1) {
      handleQuantityChange(existingIndex, 1);
    } else {
      const price = Number(cake.price) || 0;
      setItems((prev) => [
        ...prev,
        {
          cakeId: cakeId,
          cakeNameSnapshot: cake.name,
          weightSnapshot: cake.weight,
          weightUnitSnapshot: cake.weightUnit || 'g',
          priceSnapshot: price,
          price: price,
          quantity: 1,
          subtotal: price,
          imageUrlSnapshot: cake.imageUrl || '',
        },
      ]);
    }

    setSelectedCakeToAdd('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (items.length === 0) {
      setErrors({ form: 'An order must contain at least one cake item.' });
      return;
    }

    const nameVal = validateCustomerName(customerName);
    const mobileVal = validateIndianMobile(mobileNumber);

    const newErrors = {};
    if (!nameVal.isValid) newErrors.customerName = nameVal.error;
    if (!mobileVal.isValid) newErrors.mobileNumber = mobileVal.error;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const orderId = order.id || order.orderId;
      await updateOrder(orderId, {
        customerName: customerName.trim(),
        mobileNumber: mobileVal.cleaned,
        items,
        status,
        notes: notes.trim(),
      });

      if (onOrderUpdated) onOrderUpdated();
      onClose();
    } catch (err) {
      console.error('Error updating order:', err);
      setErrors({ form: err.message || 'Failed to update order.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Order: Token ${formatTokenNumber(order.tokenNumber)}`}
      maxWidth="680px"
    >
      <form onSubmit={handleSubmit} className={styles.editOrderForm} noValidate>
        {errors.form && (
          <div className={styles.formAlert}>
            <AlertCircle size={16} />
            <span>{errors.form}</span>
          </div>
        )}

        {/* Customer & Status Details */}
        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Customer Name <span className={styles.required}>*</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className={`${styles.input} ${errors.customerName ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.customerName && <span className={styles.fieldError}>{errors.customerName}</span>}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              Mobile Number <span className={styles.required}>*</span>
            </label>
            <input
              type="tel"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              className={`${styles.input} ${errors.mobileNumber ? styles.inputError : ''}`}
              disabled={isSubmitting}
            />
            {errors.mobileNumber && <span className={styles.fieldError}>{errors.mobileNumber}</span>}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Order Status</label>
            {(order.status || '').toLowerCase() === 'completed' ? (
              <div className={styles.statusReadonlyNote}>
                Completed{order.counterNumber ? ` (Counter ${order.counterNumber})` : ''} — managed via Counter Portal
              </div>
            ) : (
              <select
                value={status === 'completed' ? 'active' : status}
                onChange={(e) => setStatus(e.target.value)}
                className={styles.select}
                disabled={isSubmitting}
              >
                <option value="active">Active (Pending Pickup)</option>
                <option value="cancelled">Cancelled</option>
              </select>
            )}
          </div>
        </div>

        <div className={styles.itemsEditSection}>
          <div className={styles.itemsEditHeader}>
            <h3 className={styles.itemsSubTitle}>Order Line Items ({currentTotalItems})</h3>
            <span className={styles.totalBadge}>Total: {formatCurrency(currentTotalAmount)}</span>
          </div>

          <div className={styles.itemsListContainer}>
            {items.map((item, idx) => (
              <div key={idx} className={styles.itemEditRow}>
                <div className={styles.itemEditInfo}>
                  <strong className={styles.itemEditName}>
                    {item.cakeNameSnapshot || item.name}
                  </strong>
                  <span className={styles.itemEditWeight}>
                    {item.weightSnapshot || item.weight}{item.weightUnitSnapshot || item.weightUnit || 'g'} • {formatCurrency(item.price)} each
                  </span>
                </div>

                <div className={styles.itemEditQtyControls}>
                  <button
                    type="button"
                    className={styles.qtyBtn}
                    onClick={() => handleQuantityChange(idx, -1)}
                    disabled={isSubmitting}
                  >
                    <Minus size={14} />
                  </button>
                  <span className={styles.qtyText}>{item.quantity}</span>
                  <button
                    type="button"
                    className={styles.qtyBtn}
                    onClick={() => handleQuantityChange(idx, 1)}
                    disabled={isSubmitting}
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div className={styles.itemEditSubtotal}>
                  {formatCurrency(calculateItemSubtotal(item.price, item.quantity))}
                </div>

                <button
                  type="button"
                  className={styles.itemDeleteBtn}
                  onClick={() => handleRemoveItem(idx)}
                  title="Remove this item"
                  disabled={isSubmitting}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          {/* Add Additional Cake from Catalogue */}
          <div className={styles.addMoreRow}>
            <select
              value={selectedCakeToAdd}
              onChange={(e) => setSelectedCakeToAdd(e.target.value)}
              className={styles.selectCakeDropdown}
              disabled={isSubmitting}
            >
              <option value="">-- Add another cake variety from catalogue --</option>
              {availableCakes.map((cake) => (
                <option key={cake.id || cake.cakeId} value={cake.id || cake.cakeId}>
                  {cake.name} ({cake.weight}{cake.weightUnit}) - ₹{cake.price}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.addMoreBtn}
              onClick={handleAddCakeToOrder}
              disabled={!selectedCakeToAdd || isSubmitting}
            >
              <Plus size={16} />
              <span>Add to Order</span>
            </button>
          </div>
        </div>

        {/* Counter Remarks (if collected with remarks) */}
        {order.remarks && (
          <div className={styles.counterRemarksBanner}>
            <strong>Counter Remarks{order.counterNumber ? ` (Counter ${order.counterNumber})` : ''}:</strong> {order.remarks}
          </div>
        )}

        {/* Order Notes */}
        <div className={styles.formGroup}>
          <label className={styles.label}>Internal Notes / Pickup Details</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={styles.textarea}
            placeholder="Special instructions or notes about this order..."
            disabled={isSubmitting}
          />
        </div>

        {/* Modal Buttons */}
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
            className={styles.saveBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Updating Order...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
