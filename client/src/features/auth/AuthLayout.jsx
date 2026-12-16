import { Link } from 'react-router';
import { ArrowLeft, Layers } from 'lucide-react';
import { SITE_CONFIG } from '../../lib/siteConfig.js';
import { LifecycleSimulation } from '../../components/marketing/LifecycleSimulation.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';

export function AuthLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
      >
        Skip to main content
      </a>

      <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[var(--content-max-width)] items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)] transition-colors hover:text-[var(--accent)]"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]">
                <Layers aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
              <span>{SITE_CONFIG.name}</span>
            </Link>
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[var(--text-subtle)] transition-colors hover:text-[var(--text)]"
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
        className="grid flex-1 grid-cols-1 lg:grid-cols-12"
      >
        <div className="flex items-center justify-center bg-[var(--surface)] px-6 py-10 sm:px-10 lg:col-span-5">
          <div className="w-full max-w-[380px]">{children}</div>
        </div>

        <aside
          aria-label="Queue lifecycle preview"
          className="hidden lg:col-span-7 lg:flex lg:items-center lg:justify-center border-l border-[var(--border)] bg-[var(--bg)] p-10 xl:p-16"
        >
          <div className="w-full max-w-xl space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
                {SITE_CONFIG.shortTagline}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {SITE_CONFIG.description}
              </p>
            </div>
            <LifecycleSimulation compact />
            <p className="font-mono text-xs text-[var(--text-subtle)]">
              {SITE_CONFIG.stackSummary}
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
