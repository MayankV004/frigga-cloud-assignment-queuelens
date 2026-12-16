import { Link } from 'react-router';
import { m, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Clock,
  Fingerprint,
  Gauge,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { LifecycleSimulation } from '../../components/marketing/LifecycleSimulation.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { SITE_CONFIG } from '../../lib/siteConfig.js';

const MotionDiv = m.div;

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Enqueue with strict validation',
    body: 'Jobs arrive at Express with Zod payload validation, priority 1–5, optional scheduled runAt time, and optional idempotency keys.',
  },
  {
    step: '02',
    title: 'Atomic claim & at-least-once delivery',
    body: 'A separate Node worker claims one due job in a MongoDB transaction, writing a unique lockToken and JOB_CREATED → JOB_CLAIMED events.',
  },
  {
    step: '03',
    title: 'Backoff retries & crash lease recovery',
    body: 'Transient failures reschedule with capped exponential delay. If a worker stops renewing its heartbeat, an independent sweep recovers expired leases.',
  },
  {
    step: '04',
    title: 'Dead-letter inspection & safe replay',
    body: 'Jobs exhausting maxAttempts move to the Dead Letter Queue with lastError intact. Operators inspect timelines and trigger Generation N+1.',
  },
];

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
      'Transient handler failures reschedule with deterministic capped exponential delay across 1–5 attempts.',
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

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface)] text-[var(--text)]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-contrast)]"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[var(--content-max-width)] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--text)]"
            >
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]">
                <Layers aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
              <span>{SITE_CONFIG.name}</span>
            </Link>

            <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-5 text-[13px] font-medium text-[var(--text-muted)]">
              <a href="#features" className="transition-colors hover:text-[var(--text)]">
                Features
              </a>
              <a href="#how-it-works" className="transition-colors hover:text-[var(--text)]">
                How it works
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

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />
            {isAuthed ? (
              <Link to="/dashboard">
                <Button size="sm">Open dashboard</Button>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex min-h-8 items-center rounded-[var(--radius-sm)] px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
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
        {/* Hero */}
        <section className="border-b border-[var(--border)]">
          <div className="mx-auto grid max-w-[var(--content-max-width)] grid-cols-1 gap-10 px-6 py-14 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
            <div className="space-y-5 lg:col-span-5">
              <p className="font-mono text-xs text-[var(--text-subtle)]">
                MongoDB rs0 · Express 5 · Node.js Worker
              </p>
              <h1 className="text-3xl sm:text-[42px] font-semibold tracking-[-0.025em] text-[var(--text)] leading-[1.12]">
                Background jobs you can actually see.
              </h1>
              <p className="text-[15px] leading-relaxed text-[var(--text-muted)]">
                A MongoDB-backed job queue with atomic claims, exponential backoff, lease recovery, and a dead-letter console built for inspecting every attempt.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthed ? (
                  <>
                    <Link to="/dashboard">
                      <Button size="lg">
                        <span>Open dashboard</span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Link to="/jobs">
                      <Button variant="secondary" size="lg">
                        Explore jobs
                      </Button>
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
                    <Link to="/login">
                      <Button variant="secondary" size="lg">
                        Sign in
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <LifecycleSimulation />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="border-b border-[var(--border)]"
        >
          <div className="mx-auto max-w-[var(--content-max-width)] px-6 py-16 lg:px-8">
            <RevealBlock className="max-w-2xl space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-subtle)]">
                How it works
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)]">
                Predictable at-least-once job execution
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Every state transition is persisted alongside an immutable JobEvent inside MongoDB transactions.
              </p>
            </RevealBlock>

            <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS_STEPS.map((item, idx) => (
                <RevealBlock key={item.step} delay={idx * 0.04} className="bg-[var(--surface)] p-5 sm:p-6">
                  <div className="space-y-2">
                    <span className="inline-block font-mono text-xs text-[var(--text-subtle)]">
                      {item.step}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--text)]">
                      {item.title}
                    </h3>
                    <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
                      {item.body}
                    </p>
                  </div>
                </RevealBlock>
              ))}
            </div>
          </div>
        </section>

        {/* Features grid */}
        <section
          id="features"
          className="border-b border-[var(--border)]"
        >
          <div className="mx-auto max-w-[var(--content-max-width)] px-6 py-16 lg:px-8">
            <RevealBlock className="max-w-2xl space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-subtle)]">
                Capabilities
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)]">
                Built around inspectable queue mechanics
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Every capability below maps directly to the running Express API, MongoDB queue, and separate Node worker.
              </p>
            </RevealBlock>

            <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feat, idx) => {
                const Icon = feat.Icon;
                return (
                  <RevealBlock key={feat.title} delay={idx * 0.03}>
                    <div className="space-y-2 border-t border-[var(--border)] pt-4">
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--text-subtle)]" />
                        <span>{feat.title}</span>
                      </h3>
                      <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
                        {feat.description}
                      </p>
                    </div>
                  </RevealBlock>
                );
              })}
            </div>
          </div>
        </section>

        {/* Architecture strip */}
        <section className="border-b border-[var(--border)]">
          <div className="mx-auto max-w-[var(--content-max-width)] px-6 py-16 lg:px-8">
            <RevealBlock className="space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[var(--text-subtle)]">
                  Architecture
                </p>
                <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">
                  Decoupled API and worker processes over MongoDB rs0
                </h2>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-7 md:items-center">
                  <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-center md:col-span-2">
                    <p className="font-mono text-xs font-medium text-[var(--text)]">
                      React Client
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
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

                  <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-center">
                    <p className="font-mono text-xs font-medium text-[var(--text)]">
                      Express API
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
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

                  <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-center md:col-span-2">
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--text)]">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--status-active-border)]" />
                      <span>MongoDB rs0</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      users · jobs · jobevents
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-col items-center justify-end gap-2.5 md:flex-row">
                  <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                    ↑ Atomic claim, heartbeat &amp; lease recovery
                  </span>
                  <div className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-center md:w-auto">
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--text)]">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--status-completed-border)]" />
                      <span>Node.js Worker Process</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Allowlisted handlers · internal :9101 /metrics
                    </p>
                  </div>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>

        {/* Final CTA */}
        <section>
          <div className="mx-auto flex max-w-[var(--content-max-width)] flex-col items-start justify-between gap-4 px-6 py-12 sm:flex-row sm:items-center lg:px-8">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-[var(--text)]">
                Inspect every attempt from queue to completion.
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Create an account locally or sign in to submit simulated jobs.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {isAuthed ? (
                <Link to="/dashboard">
                  <Button size="md">Open dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/register">
                    <Button size="md">Get started</Button>
                  </Link>
                  <Link to="/login">
                    <Button variant="secondary" size="md">
                      Sign in
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex max-w-[var(--content-max-width)] flex-col items-start justify-between gap-2 px-6 py-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--text)]">
              {SITE_CONFIG.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{SITE_CONFIG.stackSummary}</span>
          </div>
          <a
            href={SITE_CONFIG.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[var(--text)] transition-colors hover:text-[var(--accent)]"
          >
            GitHub Repository
          </a>
        </div>
      </footer>
    </div>
  );
}
