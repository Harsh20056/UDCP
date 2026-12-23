// All REST API paths defined as constants.
// Mock adapter and real backend must implement exactly these paths.

export const ENDPOINTS = {
  // Auth
  AUTH_LOGIN:          '/auth/login',
  AUTH_REGISTER:       '/auth/register',
  AUTH_LOGOUT:         '/auth/logout',
  AUTH_PASSWORD:       '/auth/password',

  // Your own account
  USER_ME:             '/users/me',

  // Users (admin)
  USERS:               '/users',
  USER:                (id) => `/users/${id}`,
  USERS_PENDING_STAFF: '/users/pending-staff',
  USER_APPROVE:        (id) => `/users/${id}/approve`,
  USER_REJECT:         (id) => `/users/${id}/reject`,

  // Projects
  PROJECTS:            '/projects',
  PROJECT:             (id) => `/projects/${id}`,
  PROJECT_SUBMIT:      (id) => `/projects/${id}/submit`,
  PROJECT_STATUS:      (id) => `/projects/${id}/status`,
  PROJECT_PROGRESS:    (id) => `/projects/${id}/progress`,
  PROJECT_TIMELINE:    (id) => `/projects/${id}/timeline`,

  // Conflicts
  CONFLICTS:           '/conflicts',
  CONFLICT:            (id) => `/conflicts/${id}`,
  CONFLICT_ACKNOWLEDGE: (id) => `/conflicts/${id}/acknowledge`,
  CONFLICT_RESOLVE:    (id) => `/conflicts/${id}/resolve`,

  // Approvals
  APPROVALS:           '/approvals',
  APPROVAL_APPROVE:    (projectId) => `/approvals/${projectId}/approve`,
  APPROVAL_REJECT:     (projectId) => `/approvals/${projectId}/reject`,
  APPROVAL_ESCALATE:   (projectId) => `/approvals/${projectId}/escalate`,

  // Notifications
  NOTIFICATIONS:         '/notifications',
  NOTIFICATION_READ:     (id) => `/notifications/${id}/read`,
  NOTIFICATIONS_READ_ALL: '/notifications/read-all',
  NOTIFICATION_PREFS:    '/notifications/preferences',

  // Analytics
  ANALYTICS_COMPLETION:  '/analytics/completion-rate',
  ANALYTICS_CONFLICT:    '/analytics/conflict-trend',
  ANALYTICS_DEPT_PERF:   '/analytics/department-performance',
  ANALYTICS_BUDGET:      '/analytics/budget-utilization',

  // Audit
  AUDIT_LOGS:            '/audit-logs',

  // Citizen feedback, as staff see it
  FEEDBACK:              '/feedback',
  FEEDBACK_REVIEW:       (id) => `/feedback/${id}/review`,

  // Citizen
  CITIZEN_STATS:         '/citizen/stats',
  CITIZEN_PROJECTS:      '/citizen/projects',
  CITIZEN_PROJECT:       (id) => `/citizen/projects/${id}`,
  CITIZEN_FEEDBACK:      '/citizen/feedback',
};
