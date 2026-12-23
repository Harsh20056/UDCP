import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axiosInstance from '../api/axiosInstance.js';
import { ENDPOINTS } from '../api/endpoints.js';
import { ENV } from '../config/env.js';
import { can } from '../utils/permissions.js';
import { AuthContext } from './AuthContext.jsx';

export const NotificationContext = createContext(null);

const CHECK_EVERY = 20000;

/**
 * Connects to the server's live notices. The login cookie says who is listening.
 * The library is downloaded here because only people with notifications need it.
 */
async function connectLive(onNotice, isCancelled) {
  const { io } = await import('socket.io-client');
  if (isCancelled()) return null;
  const api = new URL(ENV.API_BASE_URL, window.location.origin);
  const socket = io(api.origin, {
    path: `${api.pathname}/socket.io`,
    withCredentials: true,
    // Vercel can't forward websockets, so the live website keeps to normal requests
    transports: import.meta.env.PROD ? ['polling'] : ['websocket', 'polling'],
  });
  socket.on('connect', onNotice); // catch up on anything missed
  socket.on('notification:new', onNotice);
  return socket;
}

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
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

  // The server says when there is something new. Without that connection, check regularly.
  // Only for users who have notifications.
  const userId = user?.id;
  useEffect(() => {
    setNotifications([]); // left over from the previous user
    if (!canView) return undefined;

    fetchNotifications();

    let waiting;
    let socket = null;
    let cancelled = false;
    if (!ENV.USE_MOCK) {
      connectLive(() => {
        // Several often arrive together: load the list once
        clearTimeout(waiting);
        waiting = setTimeout(fetchNotifications, 300);
      }, () => cancelled)
        .then((connected) => { socket = connected; })
        .catch(() => {}); // not downloaded: the regular check below still works
    }
    const interval = setInterval(() => {
      if (socket?.connected) return;
      fetchNotifications();
      if (socket && !socket.active) socket.connect();
    }, CHECK_EVERY);

    return () => {
      cancelled = true;
      clearInterval(interval);
      clearTimeout(waiting);
      socket?.disconnect();
    };
  }, [userId, canView, fetchNotifications]);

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
