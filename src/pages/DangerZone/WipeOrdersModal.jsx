import React, { useState } from 'react';
import { AlertOctagon, Lock, Download, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { deleteAllOrders } from '../../services/orderService';
import { exportOrdersToJSON } from '../../utils/exportUtils';
import { useAuth } from '../../context/AuthContext';
import styles from './DangerZone.module.css';

const CONFIRMATION_PHRASE = 'DELETE ALL ST MARYS ORDERS';

export default function WipeOrdersModal({ 
  isOpen, 
  onClose, 
  allOrders = [], 
  onWipeCompleted 
}) {
  const { reauthenticate } = useAuth();
  const [typedPhrase, setTypedPhrase] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleDownloadBackup = () => {
    exportOrdersToJSON(allOrders, `st_marys_orders_pre_wipe_backup_${Date.now()}.json`);
    setBackupDownloaded(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (typedPhrase.trim() !== CONFIRMATION_PHRASE) {
      setError(`You must type the exact confirmation phrase: "${CONFIRMATION_PHRASE}"`);
      return;
    }

    if (!adminPassword) {
      setError('Administrator password is required for security authorization.');
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Verify admin password
      await reauthenticate(adminPassword);

      // 2. Automatically trigger safety backup download if not yet downloaded
      if (!backupDownloaded && allOrders.length > 0) {
        exportOrdersToJSON(allOrders, `st_marys_orders_auto_backup_${Date.now()}.json`);
      }

      // 3. Batch delete all orders from Firestore
      const deletedCount = await deleteAllOrders();

      if (onWipeCompleted) onWipeCompleted(deletedCount);
      onClose();
    } catch (err) {
      console.error('Wipe orders error:', err);
      let msg = err.message || 'Operation failed.';
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'Incorrect administrator password. Deletion aborted.';
      }
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPhraseMatched = typedPhrase.trim() === CONFIRMATION_PHRASE;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="DANGER: Purge All Customer Orders"
      variant="danger"
      maxWidth="560px"
    >
      <form onSubmit={handleSubmit} className={styles.dangerForm} noValidate>
        <div className={styles.criticalAlertBox}>
          <AlertOctagon size={28} className={styles.criticalIcon} />
          <div className={styles.criticalText}>
            <strong>IRREVERSIBLE DESTRUCTION</strong>
            <p>
              This will permanently delete all {allOrders.length} customer order records from Cloud Firestore.
              Cake catalogue and administrator settings will <strong>NOT</strong> be affected.
            </p>
          </div>
        </div>

        {/* Safety Backup Prompt */}
        <div className={styles.backupPromptBox}>
          <div className={styles.backupLeft}>
            <Download size={18} className={styles.backupIcon} />
            <div>
              <strong>Pre-Deletion JSON Safety Backup</strong>
              <p>Download a complete offline copy of all order data before purging.</p>
            </div>
          </div>
          <button
            type="button"
            className={`${styles.downloadBackupBtn} ${backupDownloaded ? styles.downloadedBtn : ''}`}
            onClick={handleDownloadBackup}
          >
            {backupDownloaded ? '✓ Backup Saved' : 'Download Backup'}
          </button>
        </div>

        {error && (
          <div className={styles.errorBox}>
            <span>{error}</span>
          </div>
        )}

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Type Confirmation Phrase to Authorize:
          </label>
          <div className={styles.phraseToCopy}>
            <code>{CONFIRMATION_PHRASE}</code>
          </div>
          <input
            type="text"
            placeholder={`Type "${CONFIRMATION_PHRASE}" here`}
            value={typedPhrase}
            onChange={(e) => setTypedPhrase(e.target.value)}
            className={`${styles.input} ${typedPhrase && !isPhraseMatched ? styles.inputError : ''}`}
            disabled={isSubmitting}
            autoComplete="off"
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Confirm Administrator Password:
          </label>
          <div className={styles.passwordInputWrapper}>
            <Lock size={16} className={styles.lockIcon} />
            <input
              type="password"
              placeholder="Admin password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className={`${styles.input} ${styles.inputWithIcon}`}
              disabled={isSubmitting}
              autoComplete="current-password"
            />
          </div>
        </div>

        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={isSubmitting}
          >
            Abort & Keep Orders
          </button>
          <button
            type="submit"
            className={styles.criticalWipeBtn}
            disabled={!isPhraseMatched || !adminPassword || isSubmitting}
          >
            <Trash2 size={16} />
            <span>{isSubmitting ? 'Purging Orders...' : 'Permanently Delete All Orders'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
