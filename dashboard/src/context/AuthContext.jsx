import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';
import { disconnectDashboardSocket } from '../lib/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setPendingUsersCount(0);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch('/api/auth/me');
      setUser(data.user);
      setPendingUsersCount(data.pendingUsersCount || 0);
    } catch {
      setStoredToken('');
      setUser(null);
      setPendingUsersCount(0);
      disconnectDashboardSocket();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (username, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    await refreshProfile();
    return data.user;
  };

  const logout = () => {
    setStoredToken('');
    setUser(null);
    setPendingUsersCount(0);
    disconnectDashboardSocket();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        pendingUsersCount,
        setPendingUsersCount,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
