import React, { useState } from 'react';
import { AlertTriangle, Lock, RotateCcw } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { resetTokenCounter } from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';
import styles from './DangerZone.module.css';

export default function ResetCounterModal({ 
  isOpen, 
  onClose, 
  currentCounterValue = 0,
  onResetCompleted 
}) {
  const { reauthenticate } = useAuth();
  const [newCounterStart, setNewCounterStart] = useState(0);
  const [acknowledged, setAcknowledged] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!acknowledged) {
      setError('You must explicitly acknowledge the token conflict warning before proceeding.');
      return;
    }

    if (!adminPassword) {
      setError('Administrator password is required to verify authorization.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Re-authenticate admin with Firebase Auth
      await reauthenticate(adminPassword);

      // Perform reset of token counter
      await resetTokenCounter(Number(newCounterStart) || 0);

      if (onResetCompleted) onResetCompleted(Number(newCounterStart) || 0);
      onClose();
    } catch (err) {
      console.error('Reset token counter error:', err);
      let msg = err.message || 'Verification failed.';
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'Incorrect administrator password.';
      }
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Revoke / Reset Festival Token Counter"
      variant="danger"
      maxWidth="540px"
    >
      <form onSubmit={handleSubmit} className={styles.dangerForm} noValidate>
        <div className={styles.warningBox}>
          <AlertTriangle size={24} className={styles.warningIcon} />
          <div className={styles.warningText}>
            <strong>CRITICAL RISK: Token Conflicts Possible</strong>
            <p>
              Resetting the token counter will cause future orders to reuse low numbers (starting from {newCounterStart}).
              If existing orders are still active, duplicate tokens may be handed to customers.
              Historical orders will retain their original assigned tokens in Firestore.
            </p>
          </div>
        </div>

        <div className={styles.counterStatusBox}>
          <span>Current Counter Value in Firestore:</span>
          <strong>Token #{String(currentCounterValue).padStart(3, '0')}</strong>
        </div>

        {error && (
          <div className={styles.errorBox}>
            <span>{error}</span>
          </div>
        )}

        <div className={styles.formGroup}>
          <label className={styles.label}>
            New Counter Starting Value:
          </label>
          <input
            type="number"
            min="0"
            value={newCounterStart}
            onChange={(e) => setNewCounterStart(Math.max(0, parseInt(e.target.value, 10) || 0))}
            className={styles.input}
            disabled={isSubmitting}
          />
          <span className={styles.hint}>
            Default is 0. Next order placed by a customer will receive Token #{String(newCounterStart).padStart(3, '0')}.
          </span>
        </div>

        <div className={styles.checkboxGroup}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              disabled={isSubmitting}
              className={styles.checkbox}
            />
            <span>
              I understand that resetting the token counter can cause token numbering collisions if previous orders exist.
            </span>
          </label>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Re-enter Administrator Password for Verification:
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
            Cancel
          </button>
          <button
            type="submit"
            className={styles.dangerActionBtn}
            disabled={!acknowledged || !adminPassword || isSubmitting}
          >
            <RotateCcw size={16} />
            <span>{isSubmitting ? 'Verifying & Resetting...' : 'Execute Counter Reset'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
