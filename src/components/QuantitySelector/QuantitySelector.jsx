import React from 'react';
import { Plus, Minus } from 'lucide-react';
import styles from './QuantitySelector.module.css';

/**
 * Swiggy-inspired Quantity Selector Component
 * @param {Object} props
 * @param {number} props.quantity
 * @param {Function} props.onAdd
 * @param {Function} props.onRemove
 * @param {boolean} [props.disabled]
 * @param {'normal'|'small'|'compact'} [props.size]
 */
export default function QuantitySelector({ 
  quantity = 0, 
  onAdd, 
  onRemove, 
  disabled = false,
  size = 'normal' 
}) {
  if (quantity === 0) {
    return (
      <button
        type="button"
        className={`${styles.addButton} ${styles[size]}`}
        onClick={(e) => {
          e.stopPropagation();
          onAdd();
        }}
        disabled={disabled}
        aria-label="Add cake to cart"
      >
        <span className={styles.plusIcon}>+</span>
        <span className={styles.addText}>ADD</span>
      </button>
    );
  }

  return (
    <div className={`${styles.counterContainer} ${styles[size]}`} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={styles.counterBtn}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        disabled={disabled}
        aria-label="Decrease quantity"
      >
        <Minus size={size === 'small' ? 12 : 14} strokeWidth={2.5} />
      </button>

      <span className={styles.countDisplay} aria-live="polite">
        {quantity}
      </span>

      <button
        type="button"
        className={styles.counterBtn}
        onClick={(e) => {
          e.stopPropagation();
          onAdd();
        }}
        disabled={disabled}
        aria-label="Increase quantity"
      >
        <Plus size={size === 'small' ? 12 : 14} strokeWidth={2.5} />
      </button>
    </div>
  );
}
