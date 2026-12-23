import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance.js';
import { ENDPOINTS } from '../api/endpoints.js';
import { can } from '../utils/permissions.js';
import { useNotifications } from '../hooks/useNotifications.js';
import { useAuth } from '../hooks/useAuth.js';

const WorkCountsContext = createContext(null);

// Single source for the open-conflict and pending-approval counts shown in the
// sidebar and dashboard. A count is null until loaded, or if the role can't see it.
export function WorkCountsProvider({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { notifications } = useNotifications();
  const newest = notifications[0]?.id; // something happened: count again
  const [activeConflicts, setActiveConflicts] = useState(null);
  const [pendingApprovals, setPendingApprovals] = useState(null);

  const refreshCounts = useCallback(async () => {
    const [conflicts, approvals] = await Promise.allSettled([
      can(user, 'conflict:view') ? axiosInstance.get(ENDPOINTS.CONFLICTS) : null,
      can(user, 'approval:view') ? axiosInstance.get(ENDPOINTS.APPROVALS) : null,
    ]);
    // On a failed request keep the last known count
    if (conflicts.value) {
      setActiveConflicts(conflicts.value.data.data.filter(c => c.status !== 'RESOLVED').length);
    }
    if (approvals.value) {
      setPendingApprovals(approvals.value.data.data.filter(a => a.status === 'PENDING').length);
    }
  }, [user]);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts, pathname, newest]);

  const value = useMemo(
    () => ({ activeConflicts, pendingApprovals, refreshCounts }),
    [activeConflicts, pendingApprovals, refreshCounts],
  );

  return <WorkCountsContext.Provider value={value}>{children}</WorkCountsContext.Provider>;
}

export function useWorkCounts() {
  const ctx = useContext(WorkCountsContext);
  if (!ctx) throw new Error('useWorkCounts must be used within a WorkCountsProvider');
  return ctx;
}
