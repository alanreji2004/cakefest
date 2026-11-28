import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  Search,
  CheckCircle2,
  RotateCcw,
  LogOut,
  Smartphone,
  Banknote,
  Lock,
  AlertCircle,
  Eye,
  EyeOff,
  ShoppingBag,
  Clock,
  CheckCheck
} from 'lucide-react';
import CollectOrderModal from './CollectOrderModal';
import Modal from '../../components/Modal/Modal';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import {
  subscribeToOrders,
  markOrderCollected,
  revokeOrderCollection
} from '../../services/orderService';
import { formatCurrency } from '../../utils/currency';
import { formatTokenNumber } from '../../utils/tokenFormatter';
import { formatDateTime } from '../../utils/exportUtils';
import { useToast } from '../../context/ToastContext';
import youthLogo from '../../assets/youthlogo.webp';
import styles from './CounterPortal.module.css';

const COUNTER_PASSWORD = 'jsoyakundara';
const COUNTER_OPTIONS = [1, 2, 3, 4];
const STORAGE_KEY = 'cakefest_active_counter';

export default function CounterPortal() {
  const [activeCounter, setActiveCounter] = useState(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return saved ? parseInt(saved, 10) : null;
  });

  // Login form state
  const [selectedCounterChoice, setSelectedCounterChoice] = useState(1);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Orders data
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Search and view filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('pending'); // 'pending' | 'collected' | 'all'

  // Modals
  const [orderToCollect, setOrderToCollect] = useState(null);
  const [orderToRevoke, setOrderToRevoke] = useState(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const toast = useToast();

  useEffect(() => {
    const unsubscribe = subscribeToOrders((data) => {
      setOrders(data);
      setLoadingOrders(false);
    });

    return () => unsubscribe();
  }, []);

  // Login Handler
  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');

    if (passwordInput !== COUNTER_PASSWORD) {
      setLoginError('Incorrect counter password. Please enter the valid counter access key.');
      return;
    }

    sessionStorage.setItem(STORAGE_KEY, String(selectedCounterChoice));
    setActiveCounter(selectedCounterChoice);
    toast.success(`Logged into Counter ${selectedCounterChoice} successfully.`);
  };

  // Logout Handler
  const handleLogout = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setActiveCounter(null);
    setPasswordInput('');
    setLoginError('');
    toast.info('Logged out from counter portal.');
  };

  // Switch to another counter
  const handleSwitchCounter = (newCounterNum) => {
    sessionStorage.setItem(STORAGE_KEY, String(newCounterNum));
    setActiveCounter(newCounterNum);
    toast.info(`Switched active station to Counter ${newCounterNum}`);
  };

  // Orders Filtered & Sorted
  const filteredOrders = useMemo(() => {
    let result = [...orders];

    // Filter by tab
    if (filterTab === 'pending') {
      result = result.filter(
        (o) => (o.status || 'active').toLowerCase() === 'active' && !o.isDeactivated
      );
    } else if (filterTab === 'collected') {
      result = result.filter(
        (o) => (o.status || '').toLowerCase() === 'completed'
      );
    }

    // Filter by Search (Token, Name, Mobile)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((o) => {
        const tokenFormatted = formatTokenNumber(o.tokenNumber).toLowerCase();
        const tokenRaw = String(o.tokenNumber ?? '').toLowerCase();
        const name = (o.customerName || '').toLowerCase();
        const mobile = (o.mobileNumber || '').toLowerCase();

        return (
          tokenFormatted.includes(q) ||
          tokenRaw.includes(q) ||
          name.includes(q) ||
          mobile.includes(q)
        );
      });
    }

    // Sort: Pending orders lowest token number first (served in order), collected newest first
    result.sort((a, b) => {
      if (filterTab === 'collected') {
        const timeA = a.collectedAt?.seconds || 0;
        const timeB = b.collectedAt?.seconds || 0;
        return timeB - timeA;
      }
      return (Number(a.tokenNumber) || 0) - (Number(b.tokenNumber) || 0);
    });

    return result;
  }, [orders, filterTab, searchQuery]);

  // Counter Specific Metrics
  const myCounterStats = useMemo(() => {
    if (!activeCounter) return { totalAmount: 0, gpayAmount: 0, cashAmount: 0, count: 0 };

    const myOrders = orders.filter(
      (o) =>
        (o.status || '').toLowerCase() === 'completed' &&
        Number(o.counterNumber) === activeCounter
    );

    const totalAmount = myOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const gpayAmount = myOrders
      .filter((o) => (o.paymentMode || '').toLowerCase() === 'gpay')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const cashAmount = myOrders
      .filter((o) => (o.paymentMode || '').toLowerCase() === 'cash')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    return {
      totalAmount,
      gpayAmount,
      cashAmount,
      count: myOrders.length
    };
  }, [orders, activeCounter]);

  const pendingCount = orders.filter(
    (o) => (o.status || 'active').toLowerCase() === 'active' && !o.isDeactivated
  ).length;

  const collectedCount = orders.filter(
    (o) => (o.status || '').toLowerCase() === 'completed'
  ).length;

  // Mark Collected Confirmation
  const handleConfirmCollection = async (payload) => {
    await markOrderCollected(payload);
    toast.success(`Order ${formatTokenNumber(orderToCollect?.tokenNumber)} marked collected at Counter ${activeCounter}.`);
    setOrderToCollect(null);
  };

  // Revoke Status Confirmation
  const handleConfirmRevoke = async () => {
    if (!orderToRevoke) return;
    setIsRevoking(true);
    try {
      const orderId = orderToRevoke.id || orderToRevoke.orderId;
      await revokeOrderCollection(orderId, activeCounter);
      toast.warning(`Order ${formatTokenNumber(orderToRevoke.tokenNumber)} collection status revoked. Returned to Active.`);
      setOrderToRevoke(null);
    } catch (err) {
      toast.error('Failed to revoke order: ' + err.message);
    } finally {
      setIsRevoking(false);
    }
  };

  // ==============================================================
  // 1. LOGIN SCREEN (If not authenticated to a counter)
  // ==============================================================
  if (!activeCounter) {
    return (
      <div className={styles.loginPage}>
        <div className={styles.loginCard}>
          <div className={styles.loginHeader}>
            <div className={styles.loginLogoBadge}>
              <img src={youthLogo} alt="Youth Association Logo" className={styles.loginLogoImg} />
            </div>
            <span className={styles.orgTag}>St. Mary's Youth Association Kundara</span>
            <h1 className={styles.loginTitle}>Delivery Counter Login</h1>
            <p className={styles.loginSubtitle}>
              Select your delivery station and enter the counter password to fulfill customer cake orders.
            </p>
          </div>

          <form onSubmit={handleLogin} className={styles.loginForm} noValidate>
            {loginError && (
              <div className={styles.formAlert}>
                <AlertCircle size={16} />
                <span>{loginError}</span>
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Select Delivery Counter Station:</label>
              <div className={styles.counterChoiceGrid}>
                {COUNTER_OPTIONS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`${styles.counterChoiceBtn} ${selectedCounterChoice === num ? styles.counterChoiceSelected : ''}`}
                    onClick={() => setSelectedCounterChoice(num)}
                  >
                    <Store size={22} className={styles.counterChoiceIcon} />
                    <strong className={styles.counterChoiceTitle}>Counter {num}</strong>
                    <span className={styles.counterChoiceSub}>Station {num}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="counterPassword" className={styles.formLabel}>
                Counter Password:
              </label>
              <div className={styles.passwordWrapper}>
                <Lock size={16} className={styles.lockIcon} />
                <input
                  id="counterPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter counter password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className={styles.passwordInput}
                  autoFocus
                  required
                />
                <button
                  type="button"
                  className={styles.togglePasswordBtn}
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className={styles.loginSubmitBtn}>
              <CheckCircle2 size={18} />
              <span>Login as Counter {selectedCounterChoice}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==============================================================
  // 2. MAIN COUNTER PORTAL SCREEN
  // ==============================================================
  return (
    <div className={styles.counterPage}>
      {/* Top Counter Header */}
      <header className={styles.counterHeader}>
        <div className={`container-admin ${styles.headerInner}`}>
          <div className={styles.headerLeft}>
            <div className={styles.logoBadge}>
              <img src={youthLogo} alt="Youth Association Logo" className={styles.logoImg} />
            </div>
            <div>
              <span className={styles.headerOrg}>St. Mary's Youth Association Kundara</span>
              <div className={styles.activeCounterBadge}>
                <span className={styles.livePulse}></span>
                <strong>Counter {activeCounter} Station Active</strong>
              </div>
            </div>
          </div>

          <div className={styles.headerRight}>
            {/* Real-time Earnings of this Counter */}
            <div className={styles.counterStatPill}>
              <span className={styles.pillLabel}>Counter {activeCounter} Collected:</span>
              <strong className={styles.pillTotal}>{formatCurrency(myCounterStats.totalAmount, true)}</strong>
              <span className={styles.pillSub}>
                (GPay: {formatCurrency(myCounterStats.gpayAmount)} • Cash: {formatCurrency(myCounterStats.cashAmount)})
              </span>
            </div>

            {/* Switch Counter Select */}
            <div className={styles.switchWrapper}>
              <label htmlFor="stationSelect" className={styles.switchLabel}>Station:</label>
              <select
                id="stationSelect"
                value={activeCounter}
                onChange={(e) => handleSwitchCounter(Number(e.target.value))}
                className={styles.stationSelect}
              >
                {COUNTER_OPTIONS.map((num) => (
                  <option key={num} value={num}>Counter {num}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className={styles.logoutBtn}
              onClick={handleLogout}
              title="Logout from Counter"
            >
              <LogOut size={16} />
              <span>Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className={`container-admin ${styles.mainContent}`}>
        {/* Search & Tabs Toolbar */}
        <div className={styles.toolbarCard}>
          <div className={styles.searchBox}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search by Token (e.g. 001, 5), Customer Name, or Mobile Number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => setSearchQuery('')}
              >
                Clear
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className={styles.tabsRow}>
            <button
              type="button"
              className={`${styles.tabBtn} ${filterTab === 'pending' ? styles.tabActive : ''}`}
              onClick={() => setFilterTab('pending')}
            >
              <Clock size={16} />
              <span>Pending Pickup</span>
              <span className={styles.tabBadgeWarning}>{pendingCount}</span>
            </button>

            <button
              type="button"
              className={`${styles.tabBtn} ${filterTab === 'collected' ? styles.tabActive : ''}`}
              onClick={() => setFilterTab('collected')}
            >
              <CheckCheck size={16} />
              <span>Collected Orders</span>
              <span className={styles.tabBadgeSuccess}>{collectedCount}</span>
            </button>

            <button
              type="button"
              className={`${styles.tabBtn} ${filterTab === 'all' ? styles.tabActive : ''}`}
              onClick={() => setFilterTab('all')}
            >
              <ShoppingBag size={16} />
              <span>All Orders</span>
              <span className={styles.tabBadgeNeutral}>{orders.length}</span>
            </button>
          </div>
        </div>

        {/* Orders List Container */}
        {loadingOrders ? (
          <div className={styles.loadingWrapper}>
            <LoadingSpinner message="Connecting to live Firestore orders..." size="large" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className={styles.emptyCard}>
            <ShoppingBag size={48} className={styles.emptyIcon} />
            <h3 className={styles.emptyTitle}>No matching orders found</h3>
            <p className={styles.emptySubtitle}>
              {searchQuery
                ? `No orders matching query "${searchQuery}".`
                : filterTab === 'pending'
                ? 'All customer orders have been collected! Great job.'
                : 'No orders available in this view.'}
            </p>
            {searchQuery && (
              <button
                type="button"
                className={styles.resetSearchBtn}
                onClick={() => setSearchQuery('')}
              >
                Clear Search Filter
              </button>
            )}
          </div>
        ) : (
          <div className={styles.ordersGrid}>
            {filteredOrders.map((order) => {
              const isCompleted = (order.status || '').toLowerCase() === 'completed';
              const items = order.items || [];
              const itemsListText = items
                .map((i) => `${i.cakeNameSnapshot || i.name} (${i.weightSnapshot || i.weight}${i.weightUnitSnapshot || i.weightUnit || 'g'} × ${i.quantity})`)
                .join(', ');

              return (
                <div
                  key={order.id || order.orderId}
                  className={`${styles.orderCard} ${isCompleted ? styles.cardCompleted : styles.cardPending}`}
                >
                  <div className={styles.cardTop}>
                    <div className={styles.tokenBadge}>
                      <span className={styles.tokenPrefix}>TOKEN</span>
                      <strong className={styles.tokenVal}>
                        {formatTokenNumber(order.tokenNumber)}
                      </strong>
                    </div>

                    <div className={styles.statusIndicator}>
                      {isCompleted ? (
                        <div className={styles.collectedTag}>
                          <CheckCircle2 size={14} />
                          <span>
                            Collected at Counter {order.counterNumber || activeCounter} via{' '}
                            <strong>{(order.paymentMode || 'Cash').toUpperCase()}</strong>
                          </span>
                        </div>
                      ) : (
                        <div className={styles.pendingTag}>
                          <Clock size={14} />
                          <span>Ready for Pickup</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Customer Information */}
                  <div className={styles.cardCustomerSection}>
                    <div className={styles.customerNameRow}>
                      <strong className={styles.customerName}>{order.customerName}</strong>
                      <a href={`tel:${order.mobileNumber}`} className={styles.customerMobile}>
                        {order.mobileNumber}
                      </a>
                    </div>
                    {order.notes && (
                      <div className={styles.customerNotesBox}>
                        <span>Note: {order.notes}</span>
                      </div>
                    )}
                  </div>

                  {/* Cakes Summary */}
                  <div className={styles.cardItemsSection}>
                    <span className={styles.itemsLabel}>
                      Items to Deliver ({order.totalItems}):
                    </span>
                    <p className={styles.itemsSummary} title={itemsListText}>
                      {itemsListText}
                    </p>
                  </div>

                  {/* Remarks if any */}
                  {order.remarks && (
                    <div className={styles.orderRemarksSnippet}>
                      <span>Counter Remarks: {order.remarks}</span>
                    </div>
                  )}

                  {/* Card Footer with Amount and Action Button */}
                  <div className={styles.cardFooter}>
                    <div className={styles.priceGroup}>
                      <span className={styles.priceLabel}>Amount Due</span>
                      <strong className={styles.priceVal}>
                        {formatCurrency(order.totalAmount)}
                      </strong>
                    </div>

                    <div className={styles.actionBtnGroup}>
                      {!isCompleted ? (
                        <button
                          type="button"
                          className={styles.markCollectedBtn}
                          onClick={() => setOrderToCollect(order)}
                        >
                          <CheckCircle2 size={18} />
                          <span>Mark Collected</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.revokeBtn}
                          onClick={() => setOrderToRevoke(order)}
                          title="Revoke collection status and revert order back to pending"
                        >
                          <RotateCcw size={15} />
                          <span>Revoke Status</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Mark Collected Popup Modal */}
      {orderToCollect && (
        <CollectOrderModal
          isOpen={Boolean(orderToCollect)}
          onClose={() => setOrderToCollect(null)}
          order={orderToCollect}
          counterNumber={activeCounter}
          onConfirm={handleConfirmCollection}
        />
      )}

      {/* Revoke Confirmation Modal */}
      <Modal
        isOpen={Boolean(orderToRevoke)}
        onClose={() => setOrderToRevoke(null)}
        title="Revoke Order Collection Status"
        variant="danger"
        maxWidth="460px"
      >
        <div className={styles.revokeModalBody}>
          <div className={styles.revokeIconWrapper}>
            <RotateCcw size={28} className={styles.revokeAlertIcon} />
          </div>
          <h3 className={styles.revokeTitle}>
            Revert Token {formatTokenNumber(orderToRevoke?.tokenNumber)} to Pending?
          </h3>
          <p className={styles.revokeDesc}>
            This will mark order <strong>{formatTokenNumber(orderToRevoke?.tokenNumber)}</strong> for{' '}
            <strong>{orderToRevoke?.customerName}</strong> back to Active / Pending Pickup in the system.
          </p>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => setOrderToRevoke(null)}
              disabled={isRevoking}
            >
              Keep Completed
            </button>
            <button
              type="button"
              className={styles.confirmRevokeBtn}
              onClick={handleConfirmRevoke}
              disabled={isRevoking}
            >
              {isRevoking ? 'Reverting...' : 'Yes, Revoke to Active'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
