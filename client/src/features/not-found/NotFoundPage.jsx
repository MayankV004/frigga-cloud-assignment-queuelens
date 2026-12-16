import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { QueueLensMark } from '../../components/ui/QueueLensMark.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { SITE_CONFIG } from '../../lib/siteConfig.js';

export function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <div className="ql-landing-paper min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)]"
          >
            <QueueLensMark className="h-6 w-6 shrink-0 text-[var(--text)]" />
            <span>{SITE_CONFIG.name}</span>
          </Link>
          <ThemeToggle compact />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-md flex-1 items-center justify-center p-6"
      >
        <div className="w-full space-y-4 text-center">
          <p className="font-mono text-xs text-[var(--accent)]">
            404 · Not found
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
            Route not found
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            The page you requested does not exist in QueueLens.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="ql-press inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-raised)] px-4 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              <span>Back to home</span>
            </Link>
            <Link to="/dashboard">
              <Button size="lg">Open dashboard</Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
