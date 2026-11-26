import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  RotateCcw, 
  Trash2, 
  Download, 
  History, 
  FileJson, 
  FileSpreadsheet, 
  ShieldAlert
} from 'lucide-react';
import AdminHeader from '../../components/AdminHeader/AdminHeader';
import ResetCounterModal from './ResetCounterModal';
import WipeOrdersModal from './WipeOrdersModal';
import Modal from '../../components/Modal/Modal';
import LoadingSpinner from '../../components/Loading/LoadingSpinner';
import { 
  getCurrentTokenCounter, 
  clearArchivedOrders, 
  subscribeToOrders 
} from '../../services/orderService';
import { subscribeToAdminLogs } from '../../services/adminLogService';
import { exportOrdersToCSV, exportOrdersToJSON, formatDateTime } from '../../utils/exportUtils';
import { useToast } from '../../context/ToastContext';
import styles from './DangerZone.module.css';

export default function DangerZone() {
  const [orders, setOrders] = useState([]);
  const [logs, setLogs] = useState([]);
  const [tokenCounterValue, setTokenCounterValue] = useState(0);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isResetCounterOpen, setIsResetCounterOpen] = useState(false);
  const [isWipeOrdersOpen, setIsWipeOrdersOpen] = useState(false);
  const [isClearArchivedOpen, setIsClearArchivedOpen] = useState(false);
  const [clearingArchived, setClearingArchived] = useState(false);

  const toast = useToast();

  useEffect(() => {
    // 1. Fetch current token counter
    getCurrentTokenCounter()
      .then((val) => setTokenCounterValue(val))
      .catch((err) => console.error(err));

    // 2. Subscribe to orders
    const unsubOrders = subscribeToOrders((data) => {
      setOrders(data);
      setLoading(false);
    });

    // 3. Subscribe to admin audit logs
    const unsubLogs = subscribeToAdminLogs((data) => {
      setLogs(data);
    }, 40);

    return () => {
      unsubOrders();
      unsubLogs();
    };
  }, []);

  const handleExportCSV = () => {
    exportOrdersToCSV(orders, `st_marys_cakefest_orders_${Date.now()}.csv`);
    toast.success('Orders exported as CSV.');
  };

  const handleExportJSON = () => {
    exportOrdersToJSON(orders, `st_marys_cakefest_complete_backup_${Date.now()}.json`);
    toast.success('Full JSON backup downloaded successfully.');
  };

  const handleClearArchived = async () => {
    setClearingArchived(true);
    try {
      const count = await clearArchivedOrders();
      toast.success(`Purged ${count} cancelled orders from archive.`);
      setIsClearArchivedOpen(false);
    } catch (err) {
      toast.error('Failed to clear archived orders: ' + err.message);
    } finally {
      setClearingArchived(false);
    }
  };

  const cancelledCount = orders.filter((o) => (o.status || '').toLowerCase() === 'cancelled' || o.isDeactivated).length;

  return (
    <div className={styles.dangerPage}>
      <AdminHeader />

      <main className={`container-admin ${styles.mainContent}`}>
        {/* Warning Banner Header */}
        <div className={styles.dangerHeaderBanner}>
          <div className={styles.dangerBannerIcon}>
            <ShieldAlert size={36} />
          </div>
          <div>
            <span className={styles.dangerBadge}>PRIVILEGED OPERATIONS ONLY</span>
            <h1 className={styles.dangerTitle}>Administrative Danger Zone</h1>
            <p className={styles.dangerSubtitle}>
              Critical event management operations. Resetting counters or wiping orders will permanently modify the festival database. All operations require authorization and are recorded in the audit logs.
            </p>
          </div>
        </div>

        {loading ? (
          <div className={styles.loadingWrapper}>
            <LoadingSpinner message="Loading audit state and configuration..." size="large" />
          </div>
        ) : (
          <div className={styles.dangerGrid}>
            {/* Left Column: Dangerous Operations */}
            <div className={styles.operationsColumn}>
              {/* Section A: Token Counter Reset */}
              <div className={`${styles.operationCard} ${styles.warningBorder}`}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardHeaderLeft}>
                    <div className={styles.iconCircleWarning}>
                      <RotateCcw size={20} />
                    </div>
                    <div>
                      <h2 className={styles.cardTitle}>A. Reset Festival Token Counter</h2>
                      <span className={styles.cardSub}>
                        Current Counter: <strong>Token #{String(tokenCounterValue).padStart(3, '0')}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <p className={styles.desc}>
                    Resets the atomic Firestore counter document (<code className={styles.codeSnippet}>settings/tokenCounter</code>) to 0 or a specified integer.
                    Use this only during event initialization or new fest seasons.
                  </p>
                  <div className={styles.cautionAlert}>
                    <AlertTriangle size={16} className={styles.cautionIcon} />
                    <span>Requires administrator re-authentication and explicit confirmation.</span>
                  </div>
                </div>

                <div className={styles.cardFooter}>
                  <button
                    type="button"
                    className={styles.resetCounterBtn}
                    onClick={() => setIsResetCounterOpen(true)}
                  >
                    <RotateCcw size={16} />
                    <span>Reset Token Counter...</span>
                  </button>
                </div>
              </div>

              {/* Section B: Wipe All Orders */}
              <div className={`${styles.operationCard} ${styles.dangerBorder}`}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardHeaderLeft}>
                    <div className={styles.iconCircleDanger}>
                      <Trash2 size={20} />
                    </div>
                    <div>
                      <h2 className={styles.cardTitle}>B. Delete All Customer Orders</h2>
                      <span className={styles.cardSub}>
                        Current Orders in Firestore: <strong>{orders.length} orders</strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <p className={styles.desc}>
                    Batch deletes all customer order records from the festival database.
                    An offline JSON backup will be generated and saved automatically.
                    Cake catalogue and administrator credentials are <strong>never</strong> deleted.
                  </p>
                  <div className={styles.dangerAlert}>
                    <AlertTriangle size={16} className={styles.dangerIcon} />
                    <span>Requires typing strict confirmation phrase and admin password.</span>
                  </div>
                </div>

                <div className={styles.cardFooter}>
                  <button
                    type="button"
                    className={styles.wipeOrdersBtn}
                    onClick={() => setIsWipeOrdersOpen(true)}
                    disabled={orders.length === 0}
                  >
                    <Trash2 size={16} />
                    <span>Purge All Orders ({orders.length})...</span>
                  </button>
                </div>
              </div>

              {/* Section C: Export and Maintenance Operations */}
              <div className={styles.operationCard}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardHeaderLeft}>
                    <div className={styles.iconCircleInfo}>
                      <Download size={20} />
                    </div>
                    <div>
                      <h2 className={styles.cardTitle}>C. Exports & Maintenance Operations</h2>
                      <span className={styles.cardSub}>Download backups or clear archived items</span>
                    </div>
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.actionButtonsList}>
                    <button
                      type="button"
                      className={styles.actionRowBtn}
                      onClick={handleExportCSV}
                      disabled={orders.length === 0}
                    >
                      <div className={styles.actionRowLeft}>
                        <FileSpreadsheet size={18} className={styles.csvIcon} />
                        <div>
                          <strong>Export All Orders to CSV</strong>
                          <p>Spreadsheet format compatible with Microsoft Excel, Google Sheets</p>
                        </div>
                      </div>
                      <span className={styles.actionBtnTag}>Download CSV</span>
                    </button>

                    <button
                      type="button"
                      className={styles.actionRowBtn}
                      onClick={handleExportJSON}
                      disabled={orders.length === 0}
                    >
                      <div className={styles.actionRowLeft}>
                        <FileJson size={18} className={styles.jsonIcon} />
                        <div>
                          <strong>Full JSON Database Backup</strong>
                          <p>Complete data snapshots including item metadata and ISO timestamps</p>
                        </div>
                      </div>
                      <span className={styles.actionBtnTag}>Download JSON</span>
                    </button>

                    <button
                      type="button"
                      className={styles.actionRowBtn}
                      onClick={() => setIsClearArchivedOpen(true)}
                      disabled={cancelledCount === 0}
                    >
                      <div className={styles.actionRowLeft}>
                        <Trash2 size={18} className={styles.archiveIcon} />
                        <div>
                          <strong>Clear Cancelled / Archived Orders Only</strong>
                          <p>Permanently remove {cancelledCount} cancelled orders to clean up reports</p>
                        </div>
                      </div>
                      <span className={styles.actionBtnTagDanger}>Purge Cancelled ({cancelledCount})</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Administrative Activity & Audit Logs */}
            <div className={styles.logsColumn}>
              <div className={styles.logsCard}>
                <div className={styles.logsHeader}>
                  <div className={styles.logsHeaderLeft}>
                    <History size={18} />
                    <h2 className={styles.logsTitle}>Administrative Audit Trail</h2>
                  </div>
                  <span className={styles.logCountBadge}>{logs.length} events</span>
                </div>

                <div className={styles.logsBody}>
                  {logs.length === 0 ? (
                    <div className={styles.emptyLogs}>
                      <History size={32} className={styles.emptyLogsIcon} />
                      <p>No administrative activities recorded yet.</p>
                    </div>
                  ) : (
                    <div className={styles.logsTimeline}>
                      {logs.map((log) => (
                        <div key={log.id} className={styles.timelineItem}>
                          <div className={styles.timelineDot} />
                          <div className={styles.timelineContent}>
                            <div className={styles.timelineTop}>
                              <span className={styles.logAction}>{log.action}</span>
                              <span className={styles.logTime}>
                                {formatDateTime(log.timestamp)}
                              </span>
                            </div>
                            <p className={styles.logDesc}>{log.description}</p>
                            <span className={styles.logUser}>By: {log.adminId}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Reset Counter Modal */}
      <ResetCounterModal
        isOpen={isResetCounterOpen}
        onClose={() => setIsResetCounterOpen(false)}
        currentCounterValue={tokenCounterValue}
        onResetCompleted={(newVal) => {
          setTokenCounterValue(newVal);
          toast.success(`Token counter successfully reset to start at #${String(newVal).padStart(3, '0')}`);
        }}
      />

      {/* Wipe All Orders Modal */}
      <WipeOrdersModal
        isOpen={isWipeOrdersOpen}
        onClose={() => setIsWipeOrdersOpen(false)}
        allOrders={orders}
        onWipeCompleted={(count) => {
          toast.success(`Successfully deleted ${count} orders. Backup was saved.`);
        }}
      />

      {/* Clear Archived Orders Modal */}
      <Modal
        isOpen={isClearArchivedOpen}
        onClose={() => setIsClearArchivedOpen(false)}
        title="Clear Cancelled Orders"
        variant="danger"
        maxWidth="460px"
      >
        <div className={styles.clearArchivedModal}>
          <AlertTriangle size={32} className={styles.clearArchivedIcon} />
          <h3 className={styles.clearArchivedTitle}>
            Purge {cancelledCount} Cancelled Orders?
          </h3>
          <p className={styles.clearArchivedDesc}>
            This will permanently remove only orders that have already been cancelled or deactivated.
            Active and completed orders will remain untouched.
          </p>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => setIsClearArchivedOpen(false)}
              disabled={clearingArchived}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.confirmClearBtn}
              onClick={handleClearArchived}
              disabled={clearingArchived}
            >
              {clearingArchived ? 'Purging...' : 'Purge Cancelled Orders'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
