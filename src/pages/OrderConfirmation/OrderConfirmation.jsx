import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Trash2, ShoppingBag, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/currency';
import { validateCustomerName, validateIndianMobile } from '../../utils/validation';
import { placeOrderWithAtomicToken } from '../../services/orderService';
import QuantitySelector from '../../components/QuantitySelector/QuantitySelector';
import styles from './OrderConfirmation.module.css';

export default function OrderConfirmation() {
  const { cartItems, totalItems, totalAmount, addItem, removeItem, deleteItem, clearCart, isCartEmpty } = useCart();
  const navigate = useNavigate();
  const toast = useToast();

  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  if (isCartEmpty) {
    return (
      <div className={`container ${styles.emptyContainer}`}>
        <div className={styles.emptyCard}>
          <div className={styles.emptyIconCircle}>
            <ShoppingBag size={42} />
          </div>
          <h2 className={styles.emptyTitle}>Your Cake Cart is Empty</h2>
          <p className={styles.emptyText}>
            You haven't selected any cakes yet. Explore our handcrafted festival catalogue and pick your favorites.
          </p>
          <Link to="/" className={styles.backToHomeBtn}>
            <ArrowLeft size={16} />
            <span>Browse Cake Catalogue</span>
          </Link>
        </div>
      </div>
    );
  }

  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    // Validate inputs
    const nameVal = validateCustomerName(customerName);
    const mobileVal = validateIndianMobile(mobileNumber);

    const newErrors = {};
    if (!nameVal.isValid) {
      newErrors.customerName = nameVal.error;
    }
    if (!mobileVal.isValid) {
      newErrors.mobileNumber = mobileVal.error;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.error('Please resolve the errors highlighted below.');
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      // Execute atomic transaction for consecutive token allocation
      const result = await placeOrderWithAtomicToken({
        customerName: customerName.trim(),
        mobileNumber: mobileVal.cleaned,
        items: cartItems,
        notes: notes.trim(),
      });

      // Clear the temporary cart
      clearCart();

      toast.success('Your order has been confirmed successfully!');

      // Navigate to order success screen with assigned token
      navigate('/order-success', {
        state: {
          order: result.orderData,
          tokenNumber: result.tokenNumber,
          orderId: result.orderId,
        },
        replace: true,
      });
    } catch (err) {
      console.error('Order placement error:', err);
      toast.error('Failed to place order: ' + (err.message || 'Please check your connection and try again.'));
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={`container ${styles.container}`}>
        {/* Navigation header */}
        <div className={styles.topNav}>
          <button type="button" onClick={() => navigate('/')} className={styles.backBtn}>
            <ArrowLeft size={18} />
            <span>Back to Catalogue</span>
          </button>
          <h1 className={styles.pageTitle}>Review & Confirm Order</h1>
        </div>

        <div className={styles.contentGrid}>
          {/* Left Column: Cart Items Breakdown */}
          <section className={styles.cardSection}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.cardTitle}>Selected Cakes ({totalItems})</h2>
              <button
                type="button"
                className={styles.clearCartTextBtn}
                onClick={clearCart}
                title="Remove all items from cart"
              >
                Clear All
              </button>
            </div>

            <div className={styles.itemsList}>
              {cartItems.map((item) => {
                const itemId = item.id || item.cakeId;
                return (
                  <div key={itemId} className={styles.itemRow}>
                    <div className={styles.itemImageWrapper}>
                      <img
                        src={item.imageUrl || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=150'}
                        alt={item.name}
                        className={styles.itemImage}
                      />
                    </div>

                    <div className={styles.itemInfo}>
                      <div className={styles.itemTop}>
                        <h3 className={styles.itemName}>{item.name}</h3>
                        <span className={styles.itemWeight}>
                          {item.weight} {item.weightUnit || 'g'}
                        </span>
                      </div>

                      <div className={styles.itemRate}>
                        {formatCurrency(item.price)} × {item.quantity} = <strong>{formatCurrency(item.subtotal)}</strong>
                      </div>
                    </div>

                    <div className={styles.itemActions}>
                      <QuantitySelector
                        quantity={item.quantity}
                        onAdd={() => addItem(item)}
                        onRemove={() => removeItem(itemId)}
                        size="small"
                      />
                      <button
                        type="button"
                        className={styles.removeBtn}
                        onClick={() => deleteItem(itemId)}
                        title="Remove item"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bill Summary */}
            <div className={styles.billSummary}>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Total Items</span>
                <span className={styles.summaryValue}>{totalItems}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Subtotal</span>
                <span className={styles.summaryValue}>{formatCurrency(totalAmount, true)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>Packaging & Festival Box</span>
                <span className={styles.freeBadge}>FREE</span>
              </div>
              <div className={`${styles.summaryRow} ${styles.grandTotalRow}`}>
                <span className={styles.grandTotalLabel}>Grand Total</span>
                <span className={styles.grandTotalValue}>{formatCurrency(totalAmount, true)}</span>
              </div>
            </div>
          </section>

          {/* Right Column: Customer Details Form & Place Order */}
          <section className={styles.cardSection}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.cardTitle}>Customer Details</h2>
              <span className={styles.noLoginBadge}>No Login Required</span>
            </div>

            <form onSubmit={handlePlaceOrder} className={styles.form} noValidate>
              <div className={styles.formGroup}>
                <label htmlFor="customerName" className={styles.label}>
                  Your Full Name <span className={styles.required}>*</span>
                </label>
                <input
                  id="customerName"
                  type="text"
                  placeholder="e.g. John Mathew"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={`${styles.input} ${errors.customerName ? styles.inputError : ''}`}
                  autoComplete="name"
                  disabled={isSubmitting}
                />
                {errors.customerName && (
                  <span className={styles.fieldError}>{errors.customerName}</span>
                )}
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="mobileNumber" className={styles.label}>
                  Mobile Number (for Order Token & Pickup) <span className={styles.required}>*</span>
                </label>
                <div className={styles.phoneInputWrapper}>
                  <span className={styles.countryCode}>+91</span>
                  <input
                    id="mobileNumber"
                    type="tel"
                    placeholder="9876543210"
                    maxLength={10}
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                    className={`${styles.input} ${styles.phoneInput} ${errors.mobileNumber ? styles.inputError : ''}`}
                    autoComplete="tel"
                    disabled={isSubmitting}
                  />
                </div>
                {errors.mobileNumber ? (
                  <span className={styles.fieldError}>{errors.mobileNumber}</span>
                ) : (
                  <span className={styles.helperText}>We will send your order token and pickup confirmation here.</span>
                )}
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="orderNotes" className={styles.label}>
                  Special Requests / Pickup Notes (Optional)
                </label>
                <textarea
                  id="orderNotes"
                  rows={2}
                  placeholder="e.g. Prefer pickup on Sunday afternoon after holy Qurbana"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={styles.textarea}
                  disabled={isSubmitting}
                />
              </div>

              <div className={styles.noticeBox}>
                <ShieldCheck size={18} className={styles.shieldIcon} />
                <p className={styles.noticeText}>
                  Your consecutive festival token number will be generated atomically upon confirmation.
                  Payment can be completed at the festival pickup counter.
                </p>
              </div>

              <button
                type="submit"
                className={styles.placeOrderBtn}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span>Generating Token & Placing Order...</span>
                ) : (
                  <>
                    <span>Place Order • {formatCurrency(totalAmount, true)}</span>
                    <CheckCircle2 size={18} />
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
