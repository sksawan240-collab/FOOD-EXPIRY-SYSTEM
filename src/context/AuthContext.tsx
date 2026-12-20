import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken } from '../lib/api';
import { UserProfile } from '../types';

interface AuthStatus {
  adminSetupAvailable: boolean;
  hasAdmin: boolean;
  hasSessionCookie?: boolean;
  smtpConfigured: boolean;
  databaseEngine: 'mongodb' | 'sqlite';
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authStatus: AuthStatus | null;
  refreshAuthStatus: () => Promise<AuthStatus | null>;
  setSession: (token: string, user: UserProfile) => void;
  updateUserLocal: (user: UserProfile) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await apiRequest<AuthStatus>('/api/auth/status', { skipAuthRefresh: true });
      setAuthStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const status = await refreshAuthStatus();
        if (!status?.hasSessionCookie) {
          if (active) {
            setAccessToken(null);
            setUser(null);
          }
          return;
        }
        const refreshed = await apiRequest<{ accessToken: string; user: UserProfile }>(
          '/api/auth/refresh',
          { method: 'POST', skipAuthRefresh: true }
        );
        if (!active) return;
        setAccessToken(refreshed.accessToken);
        setUser(refreshed.user);
      } catch {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [refreshAuthStatus]);

  const setSession = useCallback((token: string, nextUser: UserProfile) => {
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const updateUserLocal = useCallback((nextUser: UserProfile) => {
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // Ignore network error on logout cleanup
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, authStatus, refreshAuthStatus, setSession, updateUserLocal, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
