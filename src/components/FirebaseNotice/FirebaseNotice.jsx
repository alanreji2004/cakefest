import React, { useState } from 'react';
import { Sparkles, Check } from 'lucide-react';
import { isFirebaseConfigured } from '../../services/firebase';
import { seedSampleCakes } from '../../services/cakeService';
import { useToast } from '../../context/ToastContext';
import styles from './FirebaseNotice.module.css';

export default function FirebaseNotice({ cakesCount = 0 }) {
  const [seeding, setSeeding] = useState(false);
  const [seeded, setSeeded] = useState(false);
  const toast = useToast();
  const configured = isFirebaseConfigured();

  const handleSeed = async () => {
    try {
      setSeeding(true);
      const count = await seedSampleCakes();
      setSeeded(true);
      toast.success(`Successfully populated ${count} handcrafted festive cakes!`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to seed cakes: ' + (err.message || 'Check Firestore permissions'));
    } finally {
      setSeeding(false);
    }
  };

  // If already has cakes and is configured, don't show banner
  if (cakesCount > 0 && configured) {
    return null;
  }

  return (
    <div className={styles.noticeContainer}>
      <div className={styles.noticeContent}>
        <div className={styles.iconWrapper}>
          <Sparkles size={18} className={styles.sparkleIcon} />
        </div>
        <div className={styles.textContent}>
          <span className={styles.noticeTitle}>
            {cakesCount === 0 
              ? "Welcome to St. Mary's Cake Fest Catalogue" 
              : "Firebase Configuration Notice"}
          </span>
          <p className={styles.noticeDesc}>
            {cakesCount === 0
              ? "The cake festival catalogue is currently empty. Initialize it with our traditional handcrafted plum and festive cakes."
              : "Running in local demonstration mode. To connect to your production Firebase project, fill in .env."}
          </p>
        </div>

        {cakesCount === 0 && !seeded && (
          <button
            type="button"
            className={styles.seedBtn}
            onClick={handleSeed}
            disabled={seeding}
          >
            {seeding ? 'Populating...' : '✨ Load Festive Cakes'}
          </button>
        )}

        {seeded && (
          <span className={styles.seededBadge}>
            <Check size={14} /> Cakes Loaded
          </span>
        )}
      </div>
    </div>
  );
}
