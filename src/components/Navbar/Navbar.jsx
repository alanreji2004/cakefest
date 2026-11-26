import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, ShieldCheck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/currency';
import styles from './Navbar.module.css';

export default function Navbar() {
  const { totalItems, totalAmount } = useCart();
  const { isAdmin } = useAuth();
  const location = useLocation();

  const isCartPage = location.pathname === '/checkout' || location.pathname === '/cart';

  return (
    <header className={styles.header}>
      <div className={`container ${styles.navContainer}`}>
        <Link to="/" className={styles.brand}>
          <div className={styles.logoBadge}>
            <span className={styles.crossSymbol}>✟</span>
          </div>
          <div className={styles.brandText}>
            <span className={styles.orgName}>ST. MARY'S YOUTH ASSOCIATION, KUNDARA</span>
            <span className={styles.festTitle}>St. Mary's Cake Fest</span>
          </div>
        </Link>

        <nav className={styles.navActions}>
          {isAdmin ? (
            <Link to="/admin" className={styles.adminBadgeLink} title="Go to Admin Dashboard">
              <ShieldCheck size={16} />
              <span>Admin Panel</span>
            </Link>
          ) : (
            <Link to="/admin/login" className={styles.adminLoginLink} title="Administrator Login">
              <span className={styles.adminText}>Admin</span>
            </Link>
          )}

          {!isCartPage && totalItems > 0 && (
            <Link to="/checkout" className={styles.cartButton} aria-label="View Shopping Cart">
              <div className={styles.cartIconWrapper}>
                <ShoppingBag size={18} />
                <span className={styles.cartBadge}>{totalItems}</span>
              </div>
              <span className={styles.cartAmount}>{formatCurrency(totalAmount)}</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
