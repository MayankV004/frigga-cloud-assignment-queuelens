import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { SITE_CONFIG } from '../../lib/siteConfig.js';
import { LifecycleSimulation } from '../../components/marketing/LifecycleSimulation.jsx';
import { QueueLensMark } from '../../components/ui/QueueLensMark.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';

const TRANSACTION_TRACE = `session.withTransaction(async () => {
  const job = await Job.findOneAndUpdate(
    { status: "queued", runAt: { $lte: now } },
    { $set: { status: "active", lockToken, lockedUntil } },
    { sort: { priority: -1, createdAt: 1 } }
  );
  await JobEvent.create({ jobId: job._id, type: "JOB_CLAIMED" });
});`;

export function AuthLayout({ children }) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--surface)] text-[var(--text)]">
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
              <QueueLensMark className="h-6 w-6 shrink-0 text-[var(--text)]" />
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
          className="relative hidden overflow-hidden border-l border-[var(--border)] bg-[var(--bg)] p-10 lg:col-span-7 lg:flex lg:items-center lg:justify-center xl:p-14"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 65% 50% at 85% 10%, color-mix(in oklab, var(--accent) 9%, transparent), transparent 70%), linear-gradient(to right, color-mix(in oklab, var(--border) 48%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 48%, transparent) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 28px 28px, 28px 28px',
          }}
        >
          <div className="relative z-10 w-full max-w-xl space-y-5">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] font-medium text-[var(--accent)]">
                Worker Control Plane
              </p>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
                {SITE_CONFIG.shortTagline}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {SITE_CONFIG.description}
              </p>
            </div>

            <LifecycleSimulation compact />

            <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[#1f2924] bg-[#0b0f0d] text-[#d1d5db]">
              <div className="flex items-center justify-between border-b border-[#1f2924] px-3.5 py-2 font-mono text-[11px] text-[#9ca3af]">
                <span>worker/claimJob.js</span>
                <span className="text-[#34d399]">MongoDB rs0</span>
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-[#e5e7eb]">
                <code>{TRANSACTION_TRACE}</code>
              </pre>
            </div>

            <p className="font-mono text-xs text-[var(--text-subtle)]">
              {SITE_CONFIG.stackSummary}
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
