import React from 'react';
import styles from './LoadingSpinner.module.css';

export default function LoadingSpinner({ message = 'Loading...', size = 'medium' }) {
  return (
    <div className={`${styles.container} ${styles[size]}`} role="status">
      <div className={styles.spinner}></div>
      {message && <p className={styles.message}>{message}</p>}
    </div>
  );
}
