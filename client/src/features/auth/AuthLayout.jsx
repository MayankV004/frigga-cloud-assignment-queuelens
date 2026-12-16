import { Link } from 'react-router';
import { ArrowLeft, Layers } from 'lucide-react';
import { SITE_CONFIG } from '../../lib/siteConfig.js';
import { LifecycleSimulation } from '../../components/marketing/LifecycleSimulation.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';

export function AuthLayout({ subtitle, children }) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
      >
        Skip to main content
      </a>

      <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[var(--content-max-width)] items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)] hover:text-[var(--accent)]"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--accent)]">
                <Layers aria-hidden="true" className="h-4 w-4" />
              </span>
              <span>{SITE_CONFIG.name}</span>
            </Link>
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Overview</span>
            </Link>
          </div>
          <ThemeToggle compact />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-[var(--content-max-width)] flex-1 items-center justify-center p-6 lg:px-8"
      >
        <div className="grid w-full max-w-md gap-8 lg:max-w-none lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-5">
            <Panel padding="lg" className="space-y-5 shadow-[var(--shadow-sm)]">
              <div className="space-y-1">
                <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
                  {SITE_CONFIG.name} Console
                </p>
                <p className="text-xs text-[var(--text-muted)]">{subtitle}</p>
              </div>
              {children}
            </Panel>
          </div>

          <aside
            aria-label="Queue lifecycle preview"
            className="hidden lg:col-span-7 lg:block space-y-4"
          >
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
                {SITE_CONFIG.shortTagline}
              </h2>
              <p className="max-w-xl text-sm text-[var(--text-muted)]">
                {SITE_CONFIG.description}
              </p>
            </div>
            <LifecycleSimulation compact />
            <p className="font-mono text-xs text-[var(--text-subtle)]">
              {SITE_CONFIG.stackSummary}
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
