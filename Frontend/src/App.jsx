import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import ServerWakingNotice from './components/common/ServerWakingNotice.jsx';
import { AnalyticsBanner } from './components/common/AnalyticsChoice.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <AppRoutes />
          <div className="fixed bottom-4 inset-x-4 z-[60] flex flex-col items-center gap-3 pointer-events-none">
            <ServerWakingNotice />
            <AnalyticsBanner />
          </div>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
