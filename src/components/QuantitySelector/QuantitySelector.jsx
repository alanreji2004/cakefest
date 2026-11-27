import React from 'react';
import { Plus, Minus } from 'lucide-react';
import styles from './QuantitySelector.module.css';

export default function QuantitySelector({
  quantity = 0,
  onAdd,
  onRemove,
  disabled = false,
  maxQuantity,
  size = 'normal'
}) {
  const isMaxReached = typeof maxQuantity === 'number' && quantity >= maxQuantity;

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
          if (!isMaxReached) onAdd();
        }}
        disabled={disabled || isMaxReached}
        aria-label="Increase quantity"
        title={isMaxReached ? `Limit reached: only ${maxQuantity} available` : 'Increase quantity'}
      >
        <Plus size={size === 'small' ? 12 : 14} strokeWidth={2.5} />
      </button>
    </div>
  );
}
