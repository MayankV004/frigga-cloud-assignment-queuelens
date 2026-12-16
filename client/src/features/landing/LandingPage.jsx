import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { m, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Clock,
  Fingerprint,
  Gauge,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { LifecycleSimulation } from '../../components/marketing/LifecycleSimulation.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { QueueLensMark } from '../../components/ui/QueueLensMark.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { SITE_CONFIG } from '../../lib/siteConfig.js';

const MotionDiv = m.div;

const STATE_PIPELINE = [
  { state: 'queued', event: 'JOB_CREATED', detail: 'Validated, priority 1-5, due runAt' },
  { state: 'active', event: 'JOB_CLAIMED', detail: 'Replica-set tx + UUID lockToken' },
  { state: 'retry', event: 'RETRY_SCHEDULED', detail: 'Capped exponential backoff delay' },
  { state: 'completed', event: 'JOB_COMPLETED', detail: 'Result persisted, lock released' },
  { state: 'dead', event: 'JOB_MOVED_TO_DLQ', detail: 'Max attempts hit, ready for Gen N+1' },
];

const API_SAMPLE_PAYLOAD = `POST /api/jobs
Idempotency-Key: report-q4-2026-12

{
  "name": "Quarterly Ops Digest",
  "type": "GENERATE_REPORT",
  "priority": 4,
  "maxAttempts": 3,
  "payload": { "reportName": "Q4 Ops", "failUntilAttempt": 1 }
}`;

const API_SAMPLE_RESPONSE = `201 Created
{
  "data": {
    "job": {
      "id": "6760c3a8f29e4c001a9b412e",
      "status": "queued",
      "generation": 0,
      "attempts": 0
    }
  }
}`;

const FEATURES = [
  {
    title: 'Priority scheduling',
    description:
      'Workers claim queued work ordered by priority (5 Critical to 1 Lowest), FIFO creation time, and due runAt.',
    Icon: Gauge,
  },
  {
    title: 'Scheduled jobs (runAt)',
    description:
      'Defer execution to a future UTC timestamp so workers leave future-dated work queued until due.',
    Icon: Clock,
  },
  {
    title: 'Exponential backoff retries',
    description:
      'Transient handler failures reschedule with deterministic capped exponential delay across 1-5 attempts.',
    Icon: RefreshCw,
  },
  {
    title: 'Idempotency keys',
    description:
      'Per-user Idempotency-Key deduplication returns 200 on exact replays or 409 IDEMPOTENCY_CONFLICT on payload mismatch.',
    Icon: Fingerprint,
  },
  {
    title: 'Dead Letter Queue & manual retry',
    description:
      'Exhausted jobs land in dead status with full event history and explicit confirmation before requeuing Generation N+1.',
    Icon: AlertOctagon,
  },
  {
    title: 'Lease recovery after crashes',
    description:
      'Periodic worker heartbeats extend lockedUntil; a decoupled recovery pass reclaims expired active jobs.',
    Icon: ShieldCheck,
  },
  {
    title: 'Per-user isolation',
    description:
      'Every query filters by createdBy with HTTP-only JWT cookies, authVersion revocation, and same-origin enforcement.',
    Icon: Lock,
  },
  {
    title: 'Prometheus metrics endpoint',
    description:
      'Worker process exposes bearer-protected /metrics with claim/handler histograms, retry/DLQ counters, and index-covered queue depth.',
    Icon: Activity,
  },
];

function RevealBlock({ children, delay = 0, className = '' }) {
  const shouldReduceMotion = useReducedMotion();
  if (shouldReduceMotion || typeof IntersectionObserver === 'undefined') {
    return <div className={className}>{children}</div>;
  }
  return (
    <MotionDiv
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.24, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}

export default function LandingPage() {
  useDocumentTitle('Background jobs you can actually see');
  const { user } = useCurrentUser();
  const isAuthed = Boolean(user);
  const [heroTab, setHeroTab] = useState('simulation');
  const tabPrefix = useId();
  const simTabRef = useRef(null);
  const contractTabRef = useRef(null);

  const handleHeroTabKeyDown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    event.preventDefault();
    const next = heroTab === 'simulation' ? 'contract' : 'simulation';
    setHeroTab(next);
    if (next === 'simulation') {
      simTabRef.current?.focus();
    } else {
      contractTabRef.current?.focus();
    }
  };

  return (
    <div className="ql-landing-paper min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-5 sm:px-8">
          <div className="flex items-center gap-7 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)]"
            >
              <QueueLensMark className="h-6 w-6 shrink-0 text-[var(--text)]" />
              <span>{SITE_CONFIG.name}</span>
            </Link>

            <nav
              aria-label="Landing navigation"
              className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--text-muted)]"
            >
              <a
                href="#how-it-works"
                className="transition-colors hover:text-[var(--text)]"
              >
                Mechanics
              </a>
              <a
                href="#features"
                className="transition-colors hover:text-[var(--text)]"
              >
                Capabilities
              </a>
              <a
                href="#topology"
                className="transition-colors hover:text-[var(--text)]"
              >
                Topology
              </a>
              <a
                href={SITE_CONFIG.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-[var(--text)]"
              >
                GitHub
              </a>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeToggle compact />
            {isAuthed ? (
              <Link to="/dashboard">
                <Button size="sm">Open dashboard</Button>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex min-h-8 items-center rounded-full px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-raised)] hover:text-[var(--text)]"
                >
                  Sign in
                </Link>
                <Link to="/register">
                  <Button size="sm">Get started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Centered Editorial Hero */}
        <section className="mx-auto max-w-3xl px-6 pt-12 pb-10 text-center sm:pt-20 sm:pb-12">
          <p className="font-mono text-xs font-medium text-[var(--accent)]">
            MongoDB rs0 / Express 5 / Node.js Worker
          </p>
          <h1 className="mt-4 font-serif text-4xl font-normal tracking-[-0.025em] leading-[1.08] text-[var(--text)] sm:text-[54px] lg:text-[60px]">
            Background jobs you can actually see.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-[17px]">
            A MongoDB-backed job queue with atomic worker claims, exponential
            backoff, crash lease recovery, and dead-letter replay.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isAuthed ? (
              <>
                <Link to="/dashboard">
                  <Button size="lg">
                    <span>Open dashboard</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </Link>
                <Link
                  to="/jobs"
                  className="ql-press inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--surface-raised)] px-5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  Explore jobs
                </Link>
              </>
            ) : (
              <>
                <Link to="/register">
                  <Button size="lg">
                    <span>Get started</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </Link>
                <Link
                  to="/login"
                  className="ql-press inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--surface-raised)] px-5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </section>

        {/* Borderless Centered Workbench */}
        <section className="mx-auto max-w-4xl px-5 pb-20 sm:px-8 sm:pb-24">
          <div className="mb-4 flex justify-center">
            <div
              role="tablist"
              aria-label="Hero workbench mode"
              onKeyDown={handleHeroTabKeyDown}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-raised)] p-1"
            >
              <button
                ref={simTabRef}
                id={`${tabPrefix}-tab-sim`}
                type="button"
                role="tab"
                aria-selected={heroTab === 'simulation'}
                aria-controls={`${tabPrefix}-panel-sim`}
                tabIndex={heroTab === 'simulation' ? 0 : -1}
                onClick={() => setHeroTab('simulation')}
                className={`ql-press rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  heroTab === 'simulation'
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                Live simulation
              </button>
              <button
                ref={contractTabRef}
                id={`${tabPrefix}-tab-contract`}
                type="button"
                role="tab"
                aria-selected={heroTab === 'contract'}
                aria-controls={`${tabPrefix}-panel-contract`}
                tabIndex={heroTab === 'contract' ? 0 : -1}
                onClick={() => setHeroTab('contract')}
                className={`ql-press rounded-full px-3.5 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                  heroTab === 'contract'
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                POST /api/jobs
              </button>
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--surface-raised)] p-3.5 sm:p-6">
            {heroTab === 'simulation' ? (
              <div
                id={`${tabPrefix}-panel-sim`}
                role="tabpanel"
                aria-labelledby={`${tabPrefix}-tab-sim`}
              >
                <LifecycleSimulation borderless />
              </div>
            ) : (
              <div
                id={`${tabPrefix}-panel-contract`}
                role="tabpanel"
                aria-labelledby={`${tabPrefix}-tab-contract`}
                className="overflow-hidden rounded-2xl bg-[#1a1917] text-[#f3f0ea]"
              >
                <div className="flex items-center justify-between bg-[#22201d] px-5 py-3 font-mono text-[11px] text-[#b8b3a8]">
                  <span>Validated request &amp; idempotent response</span>
                  <span className="text-[#34d399]">JSON / Zod</span>
                </div>
                <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2">
                  <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[#f3f0ea]">
                    <code>{API_SAMPLE_PAYLOAD}</code>
                  </pre>
                  <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[#a7f3d0]">
                    <code>{API_SAMPLE_RESPONSE}</code>
                  </pre>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Borderless Warm Tonal Mechanics Spread */}
        <section
          id="how-it-works"
          className="bg-[var(--surface-raised)]/55 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-5xl px-6 sm:px-8">
            <RevealBlock className="mx-auto max-w-2xl space-y-3 text-center">
              <p className="text-xs font-medium text-[var(--accent)]">
                Execution mechanics
              </p>
              <h2 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
                Predictable at-least-once job execution
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Every state transition commits alongside an immutable JobEvent inside MongoDB transactions.
              </p>
            </RevealBlock>

            <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
              <div className="space-y-9 lg:col-span-6">
                <RevealBlock delay={0.03} className="space-y-2">
                  <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                    Validate and deduplicate on enqueue
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    Express validates job payloads with Zod, indexes priority 1-5 plus scheduled runAt timestamps, and hashes Idempotency-Key payloads to return 200 on replay or 409 IDEMPOTENCY_CONFLICT on mismatch.
                  </p>
                </RevealBlock>

                <RevealBlock delay={0.07} className="space-y-2">
                  <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                    Capped exponential backoff retries
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    Transient worker failures advance attempt counts and schedule future retries with deterministic capped backoff across 1-5 attempts instead of hammering downstreams.
                  </p>
                </RevealBlock>

                <RevealBlock delay={0.11} className="space-y-2">
                  <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                    Dead-letter inspection and Generation N+1 replay
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    Exhausted jobs transition cleanly to dead with lastError intact. Operators inspect the full JobEvent timeline and confirm replay to reset transient failure flags and launch Generation N+1.
                  </p>
                </RevealBlock>
              </div>

              <RevealBlock delay={0.06} className="lg:col-span-6">
                <div className="rounded-2xl bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7">
                  <div className="space-y-1.5 pb-5">
                    <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                      Atomic claim &amp; crash lease recovery
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      A decoupled Node worker claims one due job per replica-set transaction, writing a UUID lockToken while periodic heartbeats extend lockedUntil.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {STATE_PIPELINE.map((row) => (
                      <div
                        key={row.event}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg)] px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-medium text-[var(--text)]">
                            {row.event}
                          </span>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">
                            {row.detail}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-medium text-[var(--accent)]">
                          {row.state}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </RevealBlock>
            </div>
          </div>
        </section>

        {/* Borderless Capabilities */}
        <section id="features" className="mx-auto max-w-5xl px-6 py-20 sm:px-8 sm:py-24">
          <RevealBlock className="mx-auto max-w-2xl space-y-3 text-center">
            <p className="text-xs font-medium text-[var(--accent)]">
              Capabilities
            </p>
            <h2 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
              Built around inspectable queue mechanics
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              Every item maps directly to code running in the Express API, MongoDB replica set, and isolated worker process.
            </p>
          </RevealBlock>

          <div className="mt-14 grid grid-cols-1 gap-x-14 gap-y-10 sm:grid-cols-2">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.Icon;
              return (
                <RevealBlock key={feat.title} delay={idx * 0.025}>
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-2.5 text-[15px] font-semibold text-[var(--text)]">
                      <Icon
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-[var(--accent)]"
                      />
                      <span>{feat.title}</span>
                    </h3>
                    <p className="pl-6.5 text-sm leading-relaxed text-[var(--text-muted)]">
                      {feat.description}
                    </p>
                  </div>
                </RevealBlock>
              );
            })}
          </div>
        </section>

        {/* Borderless Process Topology */}
        <section id="topology" className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
          <RevealBlock className="rounded-3xl bg-[var(--surface-raised)] p-7 sm:p-11">
            <div className="space-y-2 text-center sm:text-left">
              <p className="text-xs font-medium text-[var(--accent)]">
                System topology
              </p>
              <h2 className="font-serif text-2xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-3xl">
                Decoupled API and worker processes over MongoDB rs0
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-7 md:items-center">
              <div className="rounded-2xl bg-[var(--surface)] px-4 py-4 text-center shadow-[var(--shadow-sm)] md:col-span-2">
                <p className="font-mono text-xs font-medium text-[var(--text)]">
                  React Client
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  TanStack Query polling &amp; cookie auth
                </p>
              </div>

              <div className="flex justify-center text-[var(--text-subtle)]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-4 w-4 rotate-90 md:rotate-0"
                >
                  <path
                    d="M5 12h14m-4-4 4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="rounded-2xl bg-[var(--surface)] px-4 py-4 text-center shadow-[var(--shadow-sm)]">
                <p className="font-mono text-xs font-medium text-[var(--text)]">
                  Express API
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Zod, JWT &amp; /api/jobs
                </p>
              </div>

              <div className="flex justify-center text-[var(--text-subtle)]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-4 w-4 rotate-90 md:rotate-0"
                >
                  <path
                    d="M5 12h14m-4-4 4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="rounded-2xl bg-[var(--surface)] px-4 py-4 text-center shadow-[var(--shadow-sm)] md:col-span-2">
                <p className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--text)]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--status-active-border)]"
                  />
                  <span>MongoDB rs0</span>
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  users, jobs, jobevents
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col items-center justify-end gap-3 md:flex-row">
              <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                ↑ Atomic claim, heartbeat &amp; lease recovery
              </span>
              <div className="w-full rounded-2xl bg-[var(--surface)] px-5 py-3 text-center shadow-[var(--shadow-sm)] md:w-auto">
                <p className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--text)]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                  />
                  <span>Node.js Worker Process</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  Allowlisted handlers, internal :9101 /metrics
                </p>
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* Final Centered CTA */}
        <section className="mx-auto max-w-2xl px-6 pb-20 pt-4 text-center">
          <h2 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
            Inspect every attempt from queue to completion.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
            Create an account locally or sign in to submit simulated jobs.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {isAuthed ? (
              <Link to="/dashboard">
                <Button size="lg">Open dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/register">
                  <Button size="lg">Get started</Button>
                </Link>
                <Link
                  to="/login"
                  className="ql-press inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--surface-raised)] px-5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-3 px-6 py-10 text-xs text-[var(--text-muted)] sm:flex-row sm:px-8">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <QueueLensMark className="h-4 w-4 text-[var(--text)]" />
          <span className="font-semibold text-[var(--text)]">
            {SITE_CONFIG.name}
          </span>
          <span aria-hidden="true">-</span>
          <span className="font-mono">{SITE_CONFIG.stackSummary}</span>
        </div>
        <a
          href={SITE_CONFIG.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-[var(--accent)] hover:underline"
        >
          GitHub Repository
        </a>
      </footer>
    </div>
  );
}
