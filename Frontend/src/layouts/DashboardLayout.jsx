import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import PageOutlet from './components/PageOutlet.jsx';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import { WorkCountsProvider } from '../context/WorkCountsContext.jsx';

// Map path segments to human-readable titles
const PAGE_TITLES = {
  '/dashboard':    'Operations Dashboard',
  '/projects':     'Projects',
  '/map':          'GIS Map',
  '/conflicts':    'Conflict Detection',
  '/approvals':    'Approvals',
  '/notifications':'Notifications',
  '/analytics':    'Analytics & Insights',
  '/feedback':     'Citizen Feedback',
  '/audit-logs':   'Audit Logs',
  '/settings':     'Settings',
};

export default function DashboardLayout() {
  const { pathname } = useLocation();
  const segment = '/' + pathname.split('/')[1];
  const title = PAGE_TITLES[segment] || 'UDCP';

  // Below the lg breakpoint the sidebar is a slide-in menu
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  return (
    <WorkCountsProvider>
    <div className="min-h-screen bg-slate-50 dark:bg-slate-800 dark:bg-gray-950 flex">
      <Sidebar mobileOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && (
        <div
          className="fixed inset-0 z-[35] bg-slate-900/50 lg:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <div className="flex-1 min-w-0 lg:ml-60 flex flex-col min-h-screen">
        <Topbar title={title} onMenuClick={() => setMenuOpen(true)} />
        <main className="flex-1 pt-16 overflow-auto isolate">
          <div className="p-4 sm:p-6 max-w-screen-2xl">
            <PageOutlet />
          </div>
        </main>
      </div>
    </div>
    </WorkCountsProvider>
  );
}
