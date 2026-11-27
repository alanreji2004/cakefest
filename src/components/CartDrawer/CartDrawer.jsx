import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Trash2, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/currency';
import QuantitySelector from '../QuantitySelector/QuantitySelector';
import styles from './CartDrawer.module.css';

export default function CartDrawer() {
  const {
    cartItems,
    totalItems,
    totalAmount,
    isCartEmpty,
    isCartDrawerOpen,
    closeCartDrawer,
    addItem,
    removeItem,
    deleteItem,
    clearCart,
  } = useCart();

  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isCartDrawerOpen) {
        closeCartDrawer();
      }
    };

    if (isCartDrawerOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCartDrawerOpen, closeCartDrawer]);

  if (!isCartDrawerOpen || isCartEmpty) {
    return null;
  }

  const handleProceedToCheckout = () => {
    closeCartDrawer();
    navigate('/checkout');
  };

  return (
    <div className={styles.overlay} onClick={closeCartDrawer} role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
      <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
        <div className={styles.grabHandleWrapper}>
          <div className={styles.grabHandle} />
        </div>

        <div className={styles.header}>
          <div className={styles.headerTitleGroup}>
            <div className={styles.cartIconBadge}>
              <ShoppingBag size={18} />
            </div>
            <div>
              <h2 id="cart-drawer-title" className={styles.title}>Your Cart</h2>
              <span className={styles.itemCountText}>{totalItems} {totalItems === 1 ? 'item' : 'items'} selected</span>
            </div>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.clearBtn}
              onClick={clearCart}
              title="Remove all items"
            >
              Clear
            </button>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={closeCartDrawer}
              aria-label="Close cart popup"
            >
              <X size={20} />
            </button>
          </div>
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

                <div className={styles.itemDetails}>
                  <div className={styles.itemNameRow}>
                    <h3 className={styles.itemName}>{item.name}</h3>
                    <span className={styles.itemWeightBadge}>
                      {item.weight} {item.weightUnit || 'g'}
                    </span>
                  </div>

                  <div className={styles.itemPriceMeta}>
                    <span className={styles.unitPrice}>{formatCurrency(item.price)} each</span>
                  </div>

                  <div className={styles.itemBottomRow}>
                    <div className={styles.selectorWrapper}>
                      <QuantitySelector
                        quantity={item.quantity}
                        onAdd={() => addItem(item)}
                        onRemove={() => removeItem(itemId)}
                        size="small"
                      />
                    </div>

                    <div className={styles.itemSubtotalWrapper}>
                      <span className={styles.itemSubtotal}>{formatCurrency(item.subtotal)}</span>
                      <button
                        type="button"
                        className={styles.deleteItemBtn}
                        onClick={() => deleteItem(itemId)}
                        title="Remove item"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.footer}>
          <div className={styles.summarySection}>
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>Total Items</span>
              <span className={styles.summaryValue}>{totalItems}</span>
            </div>
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>Festival Packaging</span>
              <span className={styles.freeBadge}>FREE</span>
            </div>
            <div className={`${styles.summaryRow} ${styles.totalRow}`}>
              <span className={styles.totalLabel}>Grand Total</span>
              <span className={styles.totalAmount}>{formatCurrency(totalAmount, true)}</span>
            </div>
          </div>

          <button
            type="button"
            className={styles.checkoutBtn}
            onClick={handleProceedToCheckout}
          >
            <span>Proceed to Confirmation</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
