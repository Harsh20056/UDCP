import { lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ROUTES } from './routeConfig.js';
import { trackPage } from '../utils/analytics.js';
import ProtectedRoute from './ProtectedRoute.jsx';
import RoleBasedRoute from './RoleBasedRoute.jsx';

// Layouts
import AuthLayout from '../layouts/AuthLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import CitizenLayout from '../layouts/CitizenLayout.jsx';

// Part of the first download: the home page, and the small error pages that must work offline
import LandingPage from '../pages/public/LandingPage.jsx';
import NotFoundPage from '../pages/error/NotFoundPage.jsx';
import UnauthorizedPage from '../pages/error/UnauthorizedPage.jsx';
import PageErrorPage from '../pages/error/PageErrorPage.jsx';

// Every other page is its own file, downloaded the first time it is opened.
// A normal import of one of these anywhere would put it back in the first download.

// Public pages
const LoginPage = lazy(() => import('../pages/public/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../pages/public/RegisterPage.jsx'));
const PendingApprovalPage = lazy(() => import('../pages/public/PendingApprovalPage.jsx'));

// Staff pages
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage.jsx'));
const ProjectsListPage = lazy(() => import('../pages/projects/ProjectsListPage.jsx'));
const ProjectDetailsPage = lazy(() => import('../pages/projects/ProjectDetailsPage.jsx'));
const CreateProjectPage = lazy(() => import('../pages/projects/CreateProjectPage.jsx'));
const EditProjectPage = lazy(() => import('../pages/projects/EditProjectPage.jsx'));
const GISMapPage = lazy(() => import('../pages/map/GISMapPage.jsx'));
const ConflictsListPage = lazy(() => import('../pages/conflicts/ConflictsListPage.jsx'));
const ConflictDetailsPage = lazy(() => import('../pages/conflicts/ConflictDetailsPage.jsx'));
const ApprovalsPage = lazy(() => import('../pages/approvals/ApprovalsPage.jsx'));
const NotificationsPage = lazy(() => import('../pages/notifications/NotificationsPage.jsx'));
const AnalyticsPage = lazy(() => import('../pages/analytics/AnalyticsPage.jsx'));
const FeedbackListPage = lazy(() => import('../pages/feedback/FeedbackListPage.jsx'));
const AuditLogsPage = lazy(() => import('../pages/audit/AuditLogsPage.jsx'));
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage.jsx'));

// Citizen pages
const CitizenPortalPage = lazy(() => import('../pages/citizen/CitizenPortalPage.jsx'));
const CitizenProjectDetailsPage = lazy(() => import('../pages/citizen/CitizenProjectDetailsPage.jsx'));
const FeedbackFormPage = lazy(() => import('../pages/citizen/FeedbackFormPage.jsx'));

// Pages inside a layout: if one fails to open, the menu around it stays usable
const pages = (children) => [{ errorElement: <PageErrorPage />, children }];

const router = createBrowserRouter([
  // ── Root redirect ──────────────────────────────────────────────────────
  {
    path: '/',
    element: <LandingPage />,
  },

  // ── Auth pages ─────────────────────────────────────────────────────────
  {
    element: <AuthLayout />,
    children: pages([
      { path: ROUTES.LOGIN,            element: <LoginPage /> },
      { path: ROUTES.REGISTER,         element: <RegisterPage /> },
      { path: ROUTES.PENDING_APPROVAL, element: <PendingApprovalPage /> },
    ]),
  },

  // ── Staff dashboard (protected) ─────────────────────────────────────────
  {
    element: (
      <ProtectedRoute>
        <RoleBasedRoute requiredAction="dashboard:view">
          <DashboardLayout />
        </RoleBasedRoute>
      </ProtectedRoute>
    ),
    children: pages([
      { path: ROUTES.DASHBOARD,  element: <DashboardPage /> },

      // Projects
      { path: ROUTES.PROJECTS,   element: <ProjectsListPage /> },
      { path: '/projects/new',   element: <RoleBasedRoute requiredAction="project:create"><CreateProjectPage /></RoleBasedRoute> },
      { path: '/projects/:id',   element: <ProjectDetailsPage /> },
      { path: '/projects/:id/edit', element: <RoleBasedRoute requiredAction="project:edit"><EditProjectPage /></RoleBasedRoute> },

      // Map
      { path: ROUTES.MAP,        element: <GISMapPage /> },

      // Conflicts
      { path: ROUTES.CONFLICTS,  element: <RoleBasedRoute requiredAction="conflict:view"><ConflictsListPage /></RoleBasedRoute> },
      { path: '/conflicts/:id',  element: <RoleBasedRoute requiredAction="conflict:view"><ConflictDetailsPage /></RoleBasedRoute> },

      // Approvals
      { path: ROUTES.APPROVALS,  element: <RoleBasedRoute requiredAction="approval:view"><ApprovalsPage /></RoleBasedRoute> },

      // Notifications
      { path: ROUTES.NOTIFICATIONS, element: <NotificationsPage /> },

      // Analytics
      { path: ROUTES.ANALYTICS,  element: <RoleBasedRoute requiredAction={['analytics:view:full', 'analytics:view:dept']}><AnalyticsPage /></RoleBasedRoute> },

      // Citizen feedback
      { path: ROUTES.FEEDBACK,   element: <RoleBasedRoute requiredAction="feedback:view"><FeedbackListPage /></RoleBasedRoute> },

      // Audit
      { path: ROUTES.AUDIT_LOGS, element: <RoleBasedRoute requiredAction="audit:view"><AuditLogsPage /></RoleBasedRoute> },

      // Settings
      { path: ROUTES.SETTINGS,   element: <SettingsPage /> },
    ]),
  },

  // ── Citizen portal (public) ─────────────────────────────────────────────
  {
    element: <CitizenLayout />,
    children: pages([
      { path: ROUTES.CITIZEN,          element: <CitizenPortalPage /> },
      { path: '/citizen/projects/:id', element: <CitizenProjectDetailsPage /> },
      { path: ROUTES.CITIZEN_FEEDBACK, element: <FeedbackFormPage /> },
    ]),
  },

  // ── Error pages ────────────────────────────────────────────────────────
  { path: ROUTES.UNAUTHORIZED, element: <UnauthorizedPage /> },
  { path: '*',                 element: <NotFoundPage /> },
]);

// Count each page once it is shown, after any redirect
trackPage(router.state.location.pathname);
router.subscribe(({ location, navigation }) => {
  if (navigation.state === 'idle') trackPage(location.pathname);
});

export default function AppRoutes() {
  return <RouterProvider router={router} />;
}
