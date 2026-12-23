import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import ServerWakingNotice from './components/common/ServerWakingNotice.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <AppRoutes />
          <ServerWakingNotice />
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
