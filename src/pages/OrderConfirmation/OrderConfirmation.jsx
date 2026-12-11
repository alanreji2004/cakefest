import React, { useState, useRef } from 'react';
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
  const [notes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const nameInputRef = useRef(null);
  const mobileInputRef = useRef(null);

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

  const handleNameChange = (val) => {
    setCustomerName(val);
    if (errors.customerName) {
      const check = validateCustomerName(val);
      if (check.isValid) {
        setErrors((prev) => ({ ...prev, customerName: undefined }));
      }
    }
  };

  const handleMobileChange = (rawVal) => {
    const digits = rawVal.replace(/\D/g, '');
    setMobileNumber(digits);
    if (errors.mobileNumber) {
      const check = validateIndianMobile(digits);
      if (check.isValid) {
        setErrors((prev) => ({ ...prev, mobileNumber: undefined }));
      }
    }
  };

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
      toast.error('Please fill in your name and 10-digit mobile number correctly.');
      const targetRef = newErrors.customerName ? nameInputRef : mobileInputRef;
      if (targetRef.current) {
        targetRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetRef.current.focus();
      }
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {

      const result = await placeOrderWithAtomicToken({
        customerName: customerName.trim(),
        mobileNumber: mobileVal.cleaned,
        items: cartItems,
        notes: notes.trim(),
      });

      clearCart();

      toast.success('Your order has been confirmed successfully!');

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

        <div className={styles.topNav}>
          <button type="button" onClick={() => navigate('/')} className={styles.backBtn}>
            <ArrowLeft size={18} />
            <span>Back to Catalogue</span>
          </button>
          <h1 className={styles.pageTitle}>Review & Confirm Order</h1>
        </div>

        <form onSubmit={handlePlaceOrder} className={styles.contentGrid} noValidate>
          {/* First / Top Section: Customer Details Form */}
          <section className={styles.cardSection}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.cardTitle}>Customer Details</h2>
              <span className={styles.requiredTag}>Required</span>
            </div>

            <div className={styles.form}>
              <p className={styles.detailsGuide}>
                Please enter the full name and active 10-digit mobile number for your pickup token.
              </p>

              <div className={styles.formGroup}>
                <label htmlFor="customerName" className={styles.label}>
                  Your Full Name <span className={styles.required}>*</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="customerName"
                  type="text"
                  value={customerName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  onBlur={() => {
                    if (customerName.trim()) {
                      const check = validateCustomerName(customerName);
                      if (!check.isValid) {
                        setErrors((prev) => ({ ...prev, customerName: check.error }));
                      }
                    }
                  }}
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
                    ref={mobileInputRef}
                    id="mobileNumber"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobileNumber}
                    onChange={(e) => handleMobileChange(e.target.value)}
                    onBlur={() => {
                      if (mobileNumber.trim()) {
                        const check = validateIndianMobile(mobileNumber);
                        if (!check.isValid) {
                          setErrors((prev) => ({ ...prev, mobileNumber: check.error }));
                        }
                      }
                    }}
                    className={`${styles.input} ${styles.phoneInput} ${errors.mobileNumber ? styles.inputError : ''}`}
                    autoComplete="tel"
                    disabled={isSubmitting}
                  />
                </div>
                {errors.mobileNumber ? (
                  <span className={styles.fieldError}>{errors.mobileNumber}</span>
                ) : (
                  <span className={styles.helperText}>
                    Enter your 10-digit mobile number ({mobileNumber.length}/10 digits)
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Second Section: Selected Cakes & Order Summary */}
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
                        maxQuantity={item.availableCount ?? undefined}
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
              <div className={`${styles.summaryRow} ${styles.grandTotalRow}`}>
                <span className={styles.grandTotalLabel}>Grand Total</span>
                <span className={styles.grandTotalValue}>{formatCurrency(totalAmount, true)}</span>
              </div>
            </div>

            <div className={styles.checkoutSubmitArea}>
              <div className={styles.noticeBox}>
                <ShieldCheck size={18} className={styles.shieldIcon} />
                <p className={styles.noticeText}>
                  Payment can be completed at the pickup counter.
                </p>
              </div>

              <div className={styles.floatingSubmitBar}>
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
              </div>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
