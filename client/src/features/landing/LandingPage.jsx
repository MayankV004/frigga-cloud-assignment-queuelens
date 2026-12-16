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
import { Button } from '../../components/ui/Button.jsx';
import { QueueLensMark } from '../../components/ui/QueueLensMark.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { SITE_CONFIG } from '../../lib/siteConfig.js';

const MotionDiv = m.div;

const LIFECYCLE_STAGES = [
  {
    name: 'Queued',
    summary: 'Waiting for priority ordering and scheduled execution window',
  },
  {
    name: 'Active',
    summary: 'Claimed exclusively by one worker with periodic lease renewal',
  },
  {
    name: 'Retry scheduled',
    summary: 'Transient failure paused with exponential backoff before next try',
  },
  {
    name: 'Completed',
    summary: 'Execution output recorded and worker lock released cleanly',
  },
  {
    name: 'Dead Letter Queue',
    summary: 'Attempts exhausted, failure preserved, ready for manual replay',
  },
];

const FEATURES = [
  {
    title: 'Priority scheduling',
    description:
      'Workers claim queued work ordered by priority from Critical to Lowest, creation order, and scheduled readiness.',
    Icon: Gauge,
  },
  {
    title: 'Scheduled execution',
    description:
      'Defer jobs to any future timestamp so delayed tasks remain safely queued until they are due to run.',
    Icon: Clock,
  },
  {
    title: 'Exponential backoff retries',
    description:
      'Transient failures reschedule automatically with deterministic capped delays across configurable attempt limits.',
    Icon: RefreshCw,
  },
  {
    title: 'Idempotency protection',
    description:
      'Optional idempotency keys deduplicate matching submissions cleanly and reject conflicting payload changes.',
    Icon: Fingerprint,
  },
  {
    title: 'Dead Letter Queue & manual retry',
    description:
      'Exhausted jobs stay inspectable with full attempt history and explicit confirmation before launching a fresh generation.',
    Icon: AlertOctagon,
  },
  {
    title: 'Crash lease recovery',
    description:
      'Active workers renew leases while processing, and an automated recovery pass reclaims stalled jobs if a worker stops.',
    Icon: ShieldCheck,
  },
  {
    title: 'Workspace isolation',
    description:
      'Every queue, job detail view, and event timeline stays scoped strictly to your signed-in account.',
    Icon: Lock,
  },
  {
    title: 'Queue telemetry',
    description:
      'Track claim latency, processing duration, retries, lease recoveries, and queue depth across active workers.',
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
                How it works
              </a>
              <a
                href="#features"
                className="transition-colors hover:text-[var(--text)]"
              >
                Capabilities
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
        <section className="mx-auto max-w-3xl px-6 pt-16 pb-20 text-center sm:pt-24 sm:pb-28">
          <h1 className="font-serif text-4xl font-normal tracking-[-0.025em] leading-[1.08] text-[var(--text)] sm:text-[56px] lg:text-[64px]">
            Background jobs you can actually see.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-[18px]">
            {SITE_CONFIG.description}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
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

        {/* Borderless Warm Tonal Mechanics Spread */}
        <section
          id="how-it-works"
          className="bg-[var(--surface-raised)]/55 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-5xl px-6 sm:px-8">
            <RevealBlock className="mx-auto max-w-2xl space-y-3 text-center">
              <p className="text-xs font-medium text-[var(--accent)]">
                How it works
              </p>
              <h2 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
                Predictable execution from enqueue to replay
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Every transition is recorded in a chronological event log so you never have to guess why a background job retried or stalled.
              </p>
            </RevealBlock>

            <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
              <div className="space-y-9 lg:col-span-6">
                <RevealBlock delay={0.03} className="space-y-2">
                  <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                    Validate and deduplicate on enqueue
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    Incoming tasks are checked against strict schemas before entering the queue, ordered by priority and scheduled time, and protected against duplicate submissions with idempotency keys.
                  </p>
                </RevealBlock>

                <RevealBlock delay={0.07} className="space-y-2">
                  <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                    Recover stalled work without manual intervention
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    Only one worker can claim a due job at a time. Active workers extend their lease as they run, and expired leases are automatically reclaimed if a process stops unexpectedly.
                  </p>
                </RevealBlock>

                <RevealBlock delay={0.11} className="space-y-2">
                  <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                    Inspect failures and replay safely
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    Transient errors back off exponentially instead of flooding retries. Jobs that exhaust all attempts land in the Dead Letter Queue with their error preserved for explicit replay.
                  </p>
                </RevealBlock>
              </div>

              <RevealBlock delay={0.06} className="lg:col-span-6">
                <div className="rounded-2xl bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7">
                  <div className="space-y-1.5 pb-5">
                    <h3 className="font-serif text-xl font-normal text-[var(--text)]">
                      Lifecycle states at a glance
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      Every job follows a transparent state path from initial submission through completion or dead-letter inspection.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {LIFECYCLE_STAGES.map((stage) => (
                      <div
                        key={stage.name}
                        className="rounded-xl bg-[var(--bg)] px-4 py-3"
                      >
                        <p className="text-xs font-semibold text-[var(--text)]">
                          {stage.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {stage.summary}
                        </p>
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
              Everything you need to enqueue background work, monitor active execution, and resolve dead letters calmly.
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

        {/* Final Centered CTA */}
        <section className="mx-auto max-w-2xl px-6 pb-20 pt-4 text-center">
          <h2 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
            Inspect every attempt from queue to completion.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
            Create an account or sign in to submit jobs and follow their execution live.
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
        <div className="flex items-center gap-2">
          <QueueLensMark className="h-4 w-4 text-[var(--text)]" />
          <span className="font-semibold text-[var(--text)]">
            {SITE_CONFIG.name}
          </span>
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
