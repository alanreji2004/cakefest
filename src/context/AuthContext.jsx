import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  loginAdmin, 
  logoutAdmin, 
  onAdminAuthStateChanged, 
  reauthenticateAdmin,
  setupAdminAccount 
} from '../services/authService';
import { ADMIN_EMAIL } from '../services/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAdminAuthStateChanged(({ user, isAdmin }) => {
      setCurrentUser(user);
      setIsAdmin(isAdmin);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email, password) => {
    return loginAdmin(email, password);
  };

  const logout = async () => {
    return logoutAdmin();
  };

  const reauthenticate = async (password) => {
    return reauthenticateAdmin(password);
  };

  const registerAdmin = async (email, password) => {
    return setupAdminAccount(email, password);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAdmin,
        adminEmail: ADMIN_EMAIL,
        loading,
        login,
        logout,
        reauthenticate,
        registerAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
