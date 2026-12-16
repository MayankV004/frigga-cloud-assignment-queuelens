import { useCallback, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { m, useReducedMotion } from 'motion/react';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { ROUTE_TRANSITION } from '../../lib/motion.js';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

const SIDEBAR_STORAGE_KEY = 'ql-sidebar-collapsed';

const ROUTE_TITLES = [
  { prefix: '/dashboard', label: 'Dashboard' },
  { prefix: '/dead-letters', label: 'Dead Letter Queue' },
  { prefix: '/jobs/', label: 'Job Details' },
  { prefix: '/jobs', label: 'Jobs' },
  { prefix: '/__ui', label: 'UI Kitchen Sink' },
];

const MotionDiv = m.div;

function readCollapsedPreference() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const menuButtonRef = useRef(null);

  const { user, logout, isLoggingOut } = useCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const currentSection =
    ROUTE_TITLES.find((item) => location.pathname.startsWith(item.prefix))
      ?.label || 'QueueLens';

  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write failures.
      }
      return next;
    });
  }, []);

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
      >
        Skip to main content
      </a>

      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        returnFocusRef={menuButtonRef}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-[var(--surface)]">
        <Topbar
          title={currentSection}
          user={user}
          onSignOut={handleSignOut}
          signingOut={isLoggingOut}
          onMenuClick={() => setMobileOpen(true)}
          menuButtonRef={menuButtonRef}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[var(--content-max-width)] flex-1 p-6 lg:px-8 lg:py-7"
        >
          <MotionDiv
            key={location.pathname}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : ROUTE_TRANSITION}
          >
            <Outlet />
          </MotionDiv>
        </main>
      </div>
    </div>
  );
}
