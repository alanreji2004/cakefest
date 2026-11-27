import React from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/currency';
import styles from './CartBar.module.css';

export default function CartBar() {
  const { totalItems, totalAmount, isCartEmpty, openCartDrawer } = useCart();
  const location = useLocation();

  const isHiddenPage = location.pathname.startsWith('/admin') ||
                       location.pathname === '/checkout' ||
                       location.pathname === '/order-success';

  if (isCartEmpty || isHiddenPage) {
    return null;
  }

  const itemText = totalItems === 1 ? '1 ITEM' : `${totalItems} ITEMS`;

  return (
    <aside className={styles.cartBarWrapper} aria-label="Shopping Cart Bar">
      <div className={`container ${styles.barContainer}`}>
        <button
          type="button"
          className={styles.cartBar}
          onClick={openCartDrawer}
          aria-label={`View cart with ${totalItems} items, total ${formatCurrency(totalAmount)}`}
        >
          <div className={styles.summaryLeft}>
            <div className={styles.bagIconWrap}>
              <ShoppingBag size={16} />
            </div>
            <span className={styles.itemCount}>{itemText}</span>
            <span className={styles.divider}>|</span>
            <span className={styles.amount}>{formatCurrency(totalAmount, true)}</span>
          </div>

          <div className={styles.actionRight}>
            <span className={styles.viewCartText}>VIEW CART</span>
            <ArrowRight size={18} className={styles.arrowIcon} />
          </div>
        </button>
      </div>
    </aside>
  );
}
