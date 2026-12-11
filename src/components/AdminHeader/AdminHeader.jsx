import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Cake,
  ShoppingBag,
  AlertTriangle,
  LogOut,
  ExternalLink,
  Menu,
  X,
  MessageSquare
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import youthLogo from '../../assets/youthlogo.webp';
import styles from './AdminHeader.module.css';

export default function AdminHeader() {
  const { currentUser, adminEmail, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Administrator logged out successfully');
      navigate('/');
    } catch (err) {
      toast.error('Logout failed: ' + (err.message || 'Unknown error'));
    }
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className={styles.adminHeader}>
      <div className={`container-admin ${styles.headerContainer}`}>
        <div className={styles.leftSection}>
          <Link to="/admin" className={styles.brand}>
            <div className={styles.logoBadge}>
              <img src={youthLogo} alt="Youth Association Logo" className={styles.logoImg} decoding="async" />
            </div>
            <div className={styles.brandText}>
              <span className={styles.portalTag}>St. Mary's Youth Association Kundara</span>
              <span className={styles.title}>Cake Fest Admin</span>
            </div>
          </Link>

          <button
            type="button"
            className={styles.mobileToggle}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className={`${styles.navLinks} ${mobileMenuOpen ? styles.mobileOpen : ''}`}>
          <NavLink
            to="/admin"
            end
            className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
            onClick={closeMenu}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/admin/cakes"
            className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
            onClick={closeMenu}
          >
            <Cake size={18} />
            <span>Cakes</span>
          </NavLink>

          <NavLink
            to="/admin/orders"
            className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
            onClick={closeMenu}
          >
            <ShoppingBag size={18} />
            <span>Orders</span>
          </NavLink>

          <NavLink
            to="/admin/send-message"
            className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
            onClick={closeMenu}
          >
            <MessageSquare size={18} />
            <span>Send Message</span>
          </NavLink>

          <NavLink
            to="/admin/danger-zone"
            className={({ isActive }) => `${styles.navItem} ${styles.dangerNavItem} ${isActive ? styles.dangerActive : ''}`}
            onClick={closeMenu}
          >
            <AlertTriangle size={18} />
            <span>Danger Zone</span>
          </NavLink>

          <div className={styles.mobileDivider} />

          <div className={styles.userSection}>
            <span className={styles.adminEmail} title={currentUser?.email || adminEmail}>
              {currentUser?.email || adminEmail}
            </span>

            <Link to="/" className={styles.storeLink} target="_blank" rel="noopener noreferrer" title="View Customer Storefront">
              <ExternalLink size={15} />
              <span>Live Store</span>
            </Link>

            <button
              type="button"
              className={styles.logoutBtn}
              onClick={handleLogout}
              title="Sign out of Admin Dashboard"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
