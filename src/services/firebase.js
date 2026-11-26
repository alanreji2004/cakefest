import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || 'stmarysyouthassociationkundara@gmail.com';

/**
 * Check if Firebase is configured with real non-placeholder credentials
 */
export function isFirebaseConfigured() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  return Boolean(
    apiKey &&
    projectId &&
    !apiKey.includes('your_api_key_here') &&
    !projectId.includes('your_project_id')
  );
}

// Initialize Firebase App
let app;
if (!getApps().length) {
  try {
    app = initializeApp(firebaseConfig);
  } catch (error) {
    console.error('Firebase initialization error:', error);
    // Fallback initialize to avoid crashing app
    app = initializeApp({
      apiKey: 'AIzaSyMockKeyForInitializationOnly12345678',
      authDomain: 'st-marys-cakefest.firebaseapp.com',
      projectId: 'st-marys-cakefest',
      storageBucket: 'st-marys-cakefest.appspot.com',
      messagingSenderId: '1234567890',
      appId: '1:1234567890:web:abcdef',
    });
  }
} else {
  app = getApp();
}

export const auth = getAuth(app);
export const storage = getStorage(app);

// Initialize Firestore
let dbInstance;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  // If already initialized or cache error, fallback to getFirestore
  dbInstance = getFirestore(app);
}

export const db = dbInstance;
export default app;
