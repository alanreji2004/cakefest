import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  getDocs
} from 'firebase/firestore';
import { db } from './firebase';

const LOGS_COLLECTION = 'adminLogs';

export async function logAdminAction({ adminId, action, targetId = '', description }) {
  try {
    await addDoc(collection(db, LOGS_COLLECTION), {
      adminId: adminId || 'unknown_admin',
      action,
      targetId,
      description,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    console.error('Failed to record admin log:', error);

  }
}

export function subscribeToAdminLogs(callback, maxLogs = 50) {
  try {
    const q = query(
      collection(db, LOGS_COLLECTION),
      orderBy('timestamp', 'desc'),
      limit(maxLogs)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const logs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        callback(logs);
      },
      (error) => {
        console.error('Error subscribing to admin logs:', error);
        callback([]);
      }
    );
  } catch (err) {
    console.error('Log subscription failed:', err);
    callback([]);
    return () => {};
  }
}

export async function getAdminLogs(maxLogs = 100) {
  try {
    const q = query(
      collection(db, LOGS_COLLECTION),
      orderBy('timestamp', 'desc'),
      limit(maxLogs)
    );
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching admin logs:', error);
    return [];
  }
}
