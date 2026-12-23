import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import axiosInstance from '../api/axiosInstance.js';
import { ENDPOINTS } from '../api/endpoints.js';
import { can } from '../utils/permissions.js';
import { AuthContext } from './AuthContext.jsx';

export const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef(null);
  const { user } = useContext(AuthContext);
  const canView = can(user, 'notification:view');

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(ENDPOINTS.NOTIFICATIONS);
      setNotifications(res.data.data || []);
    } catch {
      // Silently fail — notification fetch is non-critical
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + simulated push every 20s (only for users who have notifications)
  useEffect(() => {
    if (!canView) {
      // Clear any existing interval
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      // Clear notifications left over from the previous user
      setNotifications([]);
      return;
    }

    fetchNotifications();
    intervalRef.current = setInterval(fetchNotifications, 20000);
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [canView, fetchNotifications]);

  const markAsRead = useCallback(async (id) => {
    try {
      await axiosInstance.post(ENDPOINTS.NOTIFICATION_READ(id));
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    } catch {
      // Optimistic update already done; ignore error
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await axiosInstance.post(ENDPOINTS.NOTIFICATIONS_READ_ALL);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch {
      // Leave them unread; the user can try again
    }
  }, []);

  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  const value = useMemo(() => ({
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  }), [notifications, unreadCount, loading, fetchNotifications, markAsRead, markAllAsRead]);

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
