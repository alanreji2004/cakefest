import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, ArrowLeft, AlertCircle, KeyRound, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import styles from './AdminLogin.module.css';

export default function AdminLogin() {
  const { login, registerAdmin, adminEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [email, setEmail] = useState(adminEmail);
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);

  const redirectPath = location.state?.from?.pathname || '/admin';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!password) {
      setErrorMessage('Password is required.');
      return;
    }

    if (email.trim().toLowerCase() !== adminEmail.trim().toLowerCase()) {
      setErrorMessage(`Only the designated administrative account (${adminEmail}) is permitted.`);
      return;
    }

    setIsSubmitting(true);

    try {
      if (isFirstTimeSetup) {
        // Initial admin setup via Firebase Auth
        await registerAdmin(email, password);
        toast.success('Admin account created successfully! Welcome to Cake Fest Dashboard.');
      } else {
        // Normal Admin Login
        await login(email, password);
        toast.success('Welcome back, Administrator!');
      }

      navigate(redirectPath, { replace: true });
    } catch (err) {
      console.error('Authentication error:', err);
      let message = err.message || 'Authentication failed. Please verify credentials.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        message = 'Invalid password. If this is your first time deploying, use the "First-Time Setup" option below.';
      } else if (err.code === 'auth/user-not-found') {
        message = 'No administrator account found with this email yet. Click "First-Time Setup" below to initialize it.';
      }
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.loginCard}>
        {/* Top return link */}
        <Link to="/" className={styles.backLink}>
          <ArrowLeft size={16} />
          <span>Back to Cake Fest Store</span>
        </Link>

        <div className={styles.header}>
          <div className={styles.logoBadge}>
            <ShieldCheck size={28} />
          </div>
          <span className={styles.orgTag}>ST. MARY'S YOUTH ASSOCIATION, KUNDARA</span>
          <h1 className={styles.title}>
            {isFirstTimeSetup ? 'Initialize Admin Account' : 'Admin Portal Login'}
          </h1>
          <p className={styles.subtitle}>
            {isFirstTimeSetup
              ? 'Set your secure password for the designated administrative account.'
              : 'Sign in to manage cake catalogue, orders, and token settings.'}
          </p>
        </div>

        {errorMessage && (
          <div className={styles.errorAlert} role="alert">
            <AlertCircle size={18} className={styles.errorIcon} />
            <span className={styles.errorText}>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label htmlFor="adminEmail" className={styles.label}>
              Authorized Administrator Email
            </label>
            <div className={styles.inputWrapper}>
              <Mail size={18} className={styles.inputIcon} />
              <input
                id="adminEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={styles.input}
                readOnly
                title="Admin email is locked to authorized association address"
              />
            </div>
            <span className={styles.helperText}>
              Locked to official parish address: <strong>{adminEmail}</strong>
            </span>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="adminPassword" className={styles.label}>
              Admin Password
            </label>
            <div className={styles.inputWrapper}>
              <Lock size={18} className={styles.inputIcon} />
              <input
                id="adminPassword"
                type="password"
                placeholder={isFirstTimeSetup ? 'Choose a strong password (min 6 characters)' : 'Enter your admin password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                autoComplete={isFirstTimeSetup ? 'new-password' : 'current-password'}
                disabled={isSubmitting}
                autoFocus
              />
            </div>
          </div>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span>Authenticating...</span>
            ) : isFirstTimeSetup ? (
              <>
                <UserCheck size={18} />
                <span>Create Admin Account & Log In</span>
              </>
            ) : (
              <>
                <KeyRound size={18} />
                <span>Sign In to Dashboard</span>
              </>
            )}
          </button>
        </form>

        {/* First time setup helper toggle */}
        <div className={styles.setupToggleBox}>
          <button
            type="button"
            className={styles.setupToggleBtn}
            onClick={() => {
              setIsFirstTimeSetup(!isFirstTimeSetup);
              setErrorMessage('');
            }}
          >
            {isFirstTimeSetup
              ? '← Switch back to standard Admin Login'
              : '⚡ First-time deployment? Initialize your admin account here'}
          </button>
        </div>

        <div className={styles.footerNote}>
          <p>
            Secure Firebase Authentication • Protected by server security rules
          </p>
        </div>
      </div>
    </div>
  );
}
