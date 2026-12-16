import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

const ROUTE_TITLES = [
  { prefix: '/dashboard', label: 'Dashboard' },
  { prefix: '/dead-letters', label: 'Dead Letter Queue' },
  { prefix: '/jobs/', label: 'Job Details' },
  { prefix: '/jobs', label: 'Jobs' },
];

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, isLoggingOut } = useCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();

  const currentSection =
    ROUTE_TITLES.find((item) => location.pathname.startsWith(item.prefix))
      ?.label || 'QueueLens';

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[6px] bg-[var(--primary)] px-3 py-2 text-sm font-medium text-white"
      >
        Skip to main content
      </a>

      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={currentSection}
          user={user}
          onSignOut={handleSignOut}
          signingOut={isLoggingOut}
          onMenuClick={() => setMobileOpen(true)}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
