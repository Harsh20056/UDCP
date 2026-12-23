import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import axiosInstance from '../api/axiosInstance.js';
import { ENDPOINTS } from '../api/endpoints.js';
import { can } from '../utils/permissions.js';

export const AuthContext = createContext(null);

// Holds who is logged in and until when, for display only. The login itself is a cookie
// that scripts cannot read.
const SESSION_KEY = 'udcp_session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while restoring session
  const [sessionExpired, setSessionExpired] = useState(false);

  // ─── Restore session on mount ───────────────────────────────────────────
  useEffect(() => {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      try {
        const session = JSON.parse(raw);
        // Sessions saved before the switch to cookies still hold a token: log in again
        if (!session.token && session.exp && Date.now() < session.exp) {
          setUser(session.user);
        } else {
          setSessionExpired(true);
          localStorage.removeItem(SESSION_KEY);
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
    setLoading(false);
  }, []);

  // ─── Login ──────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const res = await axiosInstance.post(ENDPOINTS.AUTH_LOGIN, { email, password });
    const { user: loggedInUser } = res.data;
    const session = {
      user: loggedInUser,
      exp: Date.now() + 8 * 3600 * 1000, // 8h
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(loggedInUser);
    setSessionExpired(false);
    return loggedInUser;
  }, []);

  // ─── Logout ─────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    axiosInstance.post(ENDPOINTS.AUTH_LOGOUT).catch(() => {}); // clears the cookie
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  // ─── Permission check ────────────────────────────────────────────────────
  const hasPermission = useCallback((action, context = {}) => {
    return can(user, action, context);
  }, [user]);

  // ─── Update user (e.g. after profile edit) ───────────────────────────────
  const updateUser = useCallback((updates) => {
    setUser(prev => {
      const updated = { ...prev, ...updates };
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const session = JSON.parse(raw);
        session.user = updated;
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }
      return updated;
    });
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    isAuthenticated: !!user,
    sessionExpired,
    login,
    logout,
    hasPermission,
    updateUser,
  }), [user, loading, sessionExpired, login, logout, hasPermission, updateUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
