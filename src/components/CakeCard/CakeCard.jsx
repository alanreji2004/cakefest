import React, { useState } from 'react';
import QuantitySelector from '../QuantitySelector/QuantitySelector';
import { formatCurrency } from '../../utils/currency';
import styles from './CakeCard.module.css';

/**
 * Modern Cake Card Component
 * @param {Object} props
 * @param {Object} props.cake
 * @param {number} props.quantity
 * @param {Function} props.onAdd
 * @param {Function} props.onRemove
 */
export default function CakeCard({ cake, quantity = 0, onAdd, onRemove }) {
  const [imgError, setImgError] = useState(false);
  const isAvailable = cake.isActive !== false;

  const fallbackImage = 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=500&auto=format&fit=crop&q=80';

  return (
    <article className={`${styles.card} ${!isAvailable ? styles.unavailable : ''}`}>
      <div className={styles.imageWrapper}>
        <img
          src={imgError || !cake.imageUrl ? fallbackImage : cake.imageUrl}
          alt={cake.name}
          className={styles.image}
          loading="lazy"
          onError={() => setImgError(true)}
        />
        {!isAvailable && (
          <div className={styles.outOfStockOverlay}>
            <span>Sold Out</span>
          </div>
        )}
        {cake.category && (
          <span className={styles.categoryBadge}>{cake.category}</span>
        )}
      </div>

      <div className={styles.content}>
        <div className={styles.details}>
          <div className={styles.headerRow}>
            <h3 className={styles.title}>{cake.name}</h3>
          </div>

          <div className={styles.metaRow}>
            <span className={styles.weightBadge}>
              {cake.weight} {cake.weightUnit || 'g'}
            </span>
            {cake.description && (
              <p className={styles.description}>{cake.description}</p>
            )}
          </div>
        </div>

        <div className={styles.actionRow}>
          <div className={styles.priceContainer}>
            <span className={styles.price}>{formatCurrency(cake.price)}</span>
          </div>

          <div className={styles.selectorWrapper}>
            {isAvailable ? (
              <QuantitySelector
                quantity={quantity}
                onAdd={onAdd}
                onRemove={onRemove}
                size="normal"
              />
            ) : (
              <span className={styles.soldOutText}>Currently Unavailable</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
