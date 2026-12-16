import { Suspense } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import { QueueLensMark } from '../../components/ui/QueueLensMark.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { ROUTE_TRANSITION } from '../../lib/motion.js';
import { SITE_CONFIG } from '../../lib/siteConfig.js';
import { AuthLayoutContext } from './authLayoutContext.js';

const MotionDiv = m.div;

export function AuthLayout({ mode, children }) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const resolvedMode =
    mode || (location.pathname.startsWith('/register') ? 'register' : 'login');
  const isLogin = resolvedMode === 'login';

  return (
    <AuthLayoutContext.Provider value={true}>
      <div className="ql-landing-paper min-h-[100dvh] grid grid-cols-1 lg:grid-cols-2 bg-[var(--bg)] text-[var(--text)]">
        <a
          href="#main-content"
          className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
        >
          Skip to main content
        </a>

        {/* Left architectural showcase half */}
        <aside
          aria-label="QueueLens overview"
          className="hidden lg:flex lg:flex-col lg:justify-between border-r border-[var(--border)] bg-[var(--surface)] px-10 py-8 xl:px-14 xl:py-10"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 65% 55% at 15% 15%, color-mix(in oklab, var(--accent) 9%, transparent), transparent 70%), linear-gradient(to right, color-mix(in oklab, var(--border) 42%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 42%, transparent) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 32px 32px, 32px 32px',
          }}
        >
          <Link
            to="/"
            className="inline-flex w-fit items-center gap-2.5 text-base font-semibold tracking-tight text-[var(--text)]"
          >
            <QueueLensMark className="h-7 w-7 shrink-0 text-[var(--text)]" />
            <span>{SITE_CONFIG.name}</span>
          </Link>

          <div className="my-auto max-w-md space-y-5 py-12">
            <h2 className="font-serif text-4xl font-normal tracking-[-0.025em] leading-[1.1] text-[var(--text)] xl:text-[44px]">
              <span className="block">Every job.</span>
              <span className="block">Every retry.</span>
              <span className="block text-[var(--accent)]">
                Completely visible.
              </span>
            </h2>
            <p className="text-[15px] leading-relaxed text-[var(--text-muted)]">
              {SITE_CONFIG.description}
            </p>
          </div>

          <div className="border-t border-[var(--border)]/70 pt-5 text-xs text-[var(--text-subtle)]">
            {SITE_CONFIG.name} Operations Console
          </div>
        </aside>

        {/* Right borderless transparent form half */}
        <div className="flex min-h-[100dvh] flex-col bg-[var(--bg)] px-5 py-6 sm:px-10 sm:py-8">
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                to="/"
                aria-label={`${SITE_CONFIG.name} home`}
                className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)] lg:hidden"
              >
                <QueueLensMark className="h-6 w-6 shrink-0 text-[var(--text)]" />
                <span>{SITE_CONFIG.name}</span>
              </Link>
              <Link
                to="/"
                className="ql-press hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--surface-raised)] px-3.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Back to home</span>
              </Link>
            </div>
            <ThemeToggle compact />
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto mt-8 flex w-full max-w-[380px] flex-col pb-10 sm:mt-14"
          >
            <div className="mb-8 flex justify-center">
              <nav
                aria-label="Authentication mode"
                className="relative inline-grid grid-cols-2 items-center rounded-full bg-[var(--surface-raised)] p-1.5"
              >
                <span
                  aria-hidden="true"
                  className="ql-toggle-thumb pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc(50%-6px)] rounded-full bg-[var(--accent)] shadow-[var(--shadow-sm)]"
                  style={{
                    transform: isLogin ? 'translateX(0%)' : 'translateX(100%)',
                  }}
                />
                <Link
                  to="/login"
                  aria-current={isLogin ? 'page' : undefined}
                  className={`relative z-10 min-w-[144px] sm:min-w-[156px] rounded-full px-5 py-2.5 text-center text-sm font-medium transition-colors duration-[var(--dur-base)] ${
                    isLogin
                      ? 'text-[var(--accent-contrast)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  aria-current={!isLogin ? 'page' : undefined}
                  className={`relative z-10 min-w-[144px] sm:min-w-[156px] rounded-full px-5 py-2.5 text-center text-sm font-medium transition-colors duration-[var(--dur-base)] ${
                    !isLogin
                      ? 'text-[var(--accent-contrast)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Create account
                </Link>
              </nav>
            </div>

            <Suspense fallback={<Skeleton variant="panel" count={2} />}>
              <MotionDiv
                key={resolvedMode}
                initial={
                  shouldReduceMotion ? false : { opacity: 0, x: isLogin ? -10 : 10 }
                }
                animate={{ opacity: 1, x: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : ROUTE_TRANSITION}
              >
                {children || <Outlet />}
              </MotionDiv>
            </Suspense>
          </main>
        </div>
      </div>
    </AuthLayoutContext.Provider>
  );
}
