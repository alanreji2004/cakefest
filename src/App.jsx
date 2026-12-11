import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';

import Navbar from './components/Navbar/Navbar';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';

import Home from './pages/Home/Home';
import OrderConfirmation from './pages/OrderConfirmation/OrderConfirmation';
import OrderSuccess from './pages/OrderSuccess/OrderSuccess';

import AdminLogin from './pages/AdminLogin/AdminLogin';
import AdminDashboard from './pages/AdminDashboard/AdminDashboard';
import CakeManagement from './pages/CakeManagement/CakeManagement';
import OrderManagement from './pages/OrderManagement/OrderManagement';
import SendMessage from './pages/SendMessage/SendMessage';
import DangerZone from './pages/DangerZone/DangerZone';
import CounterPortal from './pages/CounterPortal/CounterPortal';

function AppContent() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isCounterRoute = location.pathname.startsWith('/counter');

  return (
    <>
      {!isAdminRoute && !isCounterRoute && <Navbar />}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cart" element={<Navigate to="/checkout" replace />} />
        <Route path="/checkout" element={<OrderConfirmation />} />
        <Route path="/order-success" element={<OrderSuccess />} />

        {/* Counter Delivery & Collection Portal */}
        <Route path="/counter" element={<CounterPortal />} />

        {/* Admin Authentication */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* Protected Admin Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/cakes"
          element={
            <ProtectedRoute>
              <CakeManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <ProtectedRoute>
              <OrderManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/send-message"
          element={
            <ProtectedRoute>
              <SendMessage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/send-message"
          element={<Navigate to="/admin/send-message" replace />}
        />
        <Route
          path="/admin/danger-zone"
          element={
            <ProtectedRoute>
              <DangerZone />
            </ProtectedRoute>
          }
        />

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <CartProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
