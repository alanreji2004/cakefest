import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/currency';
import youthLogo from '../../assets/youthlogo.webp';
import styles from './Navbar.module.css';

export default function Navbar() {
  const { totalItems, totalAmount } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const isCartPage = location.pathname === '/checkout' || location.pathname === '/cart';

  return (
    <header className={styles.header}>
      <div className={`container ${styles.navContainer}`}>
        <Link to="/" className={styles.brand} aria-label="St. Mary's Youth Association Kundara - Cake Fest Home">
          <div className={styles.logoWrapper}>
            <img
              src={youthLogo}
              alt="St. Mary's Youth Association Logo"
              className={styles.logoImg}
              decoding="async"
            />
          </div>
          <div className={styles.brandText}>
            <span className={styles.orgName}>St. Mary's Youth Association Kundara</span>
            <span className={styles.festTitle}>Cake Fest 2026</span>
          </div>
        </Link>

        <nav className={styles.navActions} aria-label="Customer Actions">
          {!isCartPage && totalItems > 0 && (
            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className={styles.cartButton}
              aria-label={`View Shopping Cart, ${totalItems} items, ${formatCurrency(totalAmount)}`}
            >
              <div className={styles.cartIconWrapper}>
                <ShoppingBag size={17} strokeWidth={2.2} />
                <span className={styles.cartBadge}>{totalItems}</span>
              </div>
              <span className={styles.cartAmount}>{formatCurrency(totalAmount, true)}</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
