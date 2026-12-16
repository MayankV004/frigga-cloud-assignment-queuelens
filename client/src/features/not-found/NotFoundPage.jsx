import { Link } from 'react-router';
import { ArrowLeft, Layers } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { SITE_CONFIG } from '../../lib/siteConfig.js';

export function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[var(--content-max-width)] items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--accent)]">
              <Layers aria-hidden="true" className="h-4 w-4" />
            </span>
            <span>{SITE_CONFIG.name}</span>
          </Link>
          <ThemeToggle compact />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center p-6"
      >
        <Panel padding="lg" className="w-full space-y-4 text-center">
          <span className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1 font-mono text-xs font-semibold text-[var(--text-muted)]">
            404 · Not found
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">
            Route not found
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            The page you requested does not exist in QueueLens.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to="/">
              <Button variant="secondary">
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                <span>Back to home</span>
              </Button>
            </Link>
            <Link to="/dashboard">
              <Button>Open dashboard</Button>
            </Link>
          </div>
        </Panel>
      </main>
    </div>
  );
}
