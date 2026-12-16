import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { SITE_CONFIG } from '../../lib/siteConfig.js';
import { QueueLensMark } from '../../components/ui/QueueLensMark.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';

const HIGHLIGHTS = [
  {
    title: 'Exclusive worker claims',
    body: 'Due jobs are claimed once with active lease heartbeats and automatic recovery if a worker stops.',
  },
  {
    title: 'Backoff retries & audit timelines',
    body: 'Every claim, transient retry, and completion event stays recorded cleanly in chronological order.',
  },
  {
    title: 'Dead-letter inspection & replay',
    body: 'Exhausted jobs keep their error context intact so you can review and requeue a fresh generation safely.',
  },
];

export function AuthLayout({ children }) {
  return (
    <div className="ql-landing-paper min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
      >
        Skip to main content
      </a>

      <header className="bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)] transition-colors hover:text-[var(--accent)]"
            >
              <QueueLensMark className="h-6 w-6 shrink-0 text-[var(--text)]" />
              <span>{SITE_CONFIG.name}</span>
            </Link>
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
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
        className="mx-auto flex w-full max-w-5xl flex-1 items-center px-5 py-10 sm:px-8"
      >
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="mx-auto w-full max-w-[400px] lg:col-span-5 lg:max-w-none">
            <div className="rounded-2xl bg-[var(--surface)] p-7 shadow-[var(--shadow-md)] sm:p-8">
              {children}
            </div>
          </div>

          <aside
            aria-label="QueueLens overview"
            className="hidden space-y-7 lg:col-span-7 lg:block"
          >
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[var(--accent)]">
                Operations console
              </p>
              <h2 className="font-serif text-3xl font-normal tracking-[-0.02em] leading-[1.15] text-[var(--text)] xl:text-[38px]">
                {SITE_CONFIG.shortTagline}
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">
                {SITE_CONFIG.description}
              </p>
            </div>

            <div className="space-y-3">
              {HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl bg-[var(--surface-raised)]/75 px-5 py-4"
                >
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
