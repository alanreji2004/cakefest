import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../Loading/LoadingSpinner';

export default function ProtectedRoute({ children }) {
  const { currentUser, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSpinner message="Verifying administrative access..." size="large" />
      </div>
    );
  }

  if (!currentUser || !isAdmin) {
    // Redirect unauthorized user or guest to admin login
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return children;
}
