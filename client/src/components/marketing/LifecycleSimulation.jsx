import { useEffect, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { getJobStatusConfig } from '../../lib/jobStatus.js';

const MotionDiv = m.div;

/**
 * Deterministic client-side lifecycle frames illustrating:
 * - Job A: queued -> active -> completed
 * - Job B: queued -> active -> retry (1/3 -> 2/3) -> completed
 * - Job C: queued -> active -> exhausts 3/3 -> dead (DLQ)
 */
const SIMULATION_FRAMES = [
  {
    caption: 'Workers claim due jobs atomically with lockToken leases',
    jobs: [
      {
        id: 'sim-report',
        name: 'Quarterly Ops Digest',
        type: 'GENERATE_REPORT',
        status: 'active',
        attemptLabel: '1/3',
        note: 'Claimed by worker-01 · lease 15s',
      },
      {
        id: 'sim-email',
        name: 'Invoice Receipt Mail',
        type: 'SEND_EMAIL',
        status: 'queued',
        attemptLabel: '0/3',
        note: 'Waiting in queue · priority 4',
      },
      {
        id: 'sim-image',
        name: 'Hero Banner Resize',
        type: 'RESIZE_IMAGE',
        status: 'queued',
        attemptLabel: '0/3',
        note: 'Waiting in queue · priority 3',
      },
    ],
  },
  {
    caption: 'Job A completes; Job B hits transient error and schedules retry 1/3 → 2/3',
    jobs: [
      {
        id: 'sim-report',
        name: 'Quarterly Ops Digest',
        type: 'GENERATE_REPORT',
        status: 'completed',
        attemptLabel: '1/3',
        note: 'JOB_COMPLETED · lock released',
      },
      {
        id: 'sim-email',
        name: 'Invoice Receipt Mail',
        type: 'SEND_EMAIL',
        status: 'queued',
        attemptLabel: '1/3',
        note: 'RETRY_SCHEDULED · backoff 2s (next 2/3)',
      },
      {
        id: 'sim-image',
        name: 'Hero Banner Resize',
        type: 'RESIZE_IMAGE',
        status: 'active',
        attemptLabel: '2/3',
        note: 'Processing attempt 2/3',
      },
    ],
  },
  {
    caption: 'Job B succeeds on attempt 2/3; Job C exhausts attempts → DLQ',
    jobs: [
      {
        id: 'sim-report',
        name: 'Quarterly Ops Digest',
        type: 'GENERATE_REPORT',
        status: 'completed',
        attemptLabel: '1/3',
        note: 'JOB_COMPLETED · audit timeline saved',
      },
      {
        id: 'sim-email',
        name: 'Invoice Receipt Mail',
        type: 'SEND_EMAIL',
        status: 'completed',
        attemptLabel: '2/3',
        note: 'Succeeded on retry 2/3',
      },
      {
        id: 'sim-image',
        name: 'Hero Banner Resize',
        type: 'RESIZE_IMAGE',
        status: 'dead',
        attemptLabel: '3/3',
        note: 'JOB_MOVED_TO_DLQ · ready for Gen 1 replay',
      },
    ],
  },
];

const FINAL_FRAME_INDEX = SIMULATION_FRAMES.length - 1;

export function LifecycleSimulation({ compact = false, borderless = false }) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef(null);
  const [frameIndex, setFrameIndex] = useState(
    shouldReduceMotion ? FINAL_FRAME_INDEX : 0
  );
  const [userPaused, setUserPaused] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document !== 'undefined'
      ? document.visibilityState !== 'hidden'
      : true
  );

  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }
    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setIsInView(entries[0].isIntersecting);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const isRunning =
    !shouldReduceMotion && !userPaused && isInView && isTabVisible;

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % SIMULATION_FRAMES.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const activeIndex = shouldReduceMotion ? FINAL_FRAME_INDEX : frameIndex;
  const frame = SIMULATION_FRAMES[activeIndex];

  return (
    <div ref={containerRef} className="w-full">
      <div
        className={`overflow-hidden ${
          borderless
            ? 'rounded-2xl bg-[var(--surface)] shadow-[var(--shadow-sm)]'
            : 'rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2.5 ${
            borderless
              ? 'bg-[var(--surface-raised)]/55'
              : 'border-b border-[var(--border)] bg-[var(--bg)]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text)]">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full bg-[var(--accent)] ${
                  isRunning ? 'ql-status-pulse' : ''
                }`}
              />
              <span>Simulation</span>
            </span>
            <span className="text-[var(--border-strong)]" aria-hidden="true">
              /
            </span>
            <span className="truncate font-mono text-[11px] tabular-nums text-[var(--text-subtle)]">
              step {activeIndex + 1}/{SIMULATION_FRAMES.length}
            </span>
          </div>

          {!shouldReduceMotion && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setUserPaused((p) => !p)}
                aria-label={userPaused ? 'Play simulation' : 'Pause simulation'}
                className="ql-press inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer"
              >
                {userPaused ? (
                  <>
                    <Play aria-hidden="true" className="h-3 w-3" />
                    <span>Play</span>
                  </>
                ) : (
                  <>
                    <Pause aria-hidden="true" className="h-3 w-3" />
                    <span>Pause</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setFrameIndex(0)}
                aria-label="Restart simulation"
                className="ql-press inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer"
              >
                <RotateCcw aria-hidden="true" className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <div
          className={`${
            borderless
              ? 'divide-y divide-[var(--border)]/50'
              : 'divide-y divide-[var(--border)]'
          } ${compact ? 'text-xs' : 'text-sm'}`}
        >
          {frame.jobs.map((job) => {
            const statusCfg = getJobStatusConfig(job.status);
            const StatusIcon = statusCfg.Icon;
            return (
              <MotionDiv
                key={job.id}
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="truncate font-medium text-[var(--text)]">
                      {job.name}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-subtle)]">
                      {job.type}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--text-subtle)]">
                    {job.note}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    {job.attemptLabel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${statusCfg.badgeClasses}`}
                  >
                    {statusCfg.pulse && !shouldReduceMotion && (
                      <span
                        aria-hidden="true"
                        className="ql-status-pulse h-1.5 w-1.5 rounded-full bg-current"
                      />
                    )}
                    <StatusIcon
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 ${
                        statusCfg.spin && !shouldReduceMotion ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{statusCfg.label}</span>
                  </span>
                </div>
              </MotionDiv>
            );
          })}
        </div>

        <div
          className={`px-4 py-2 text-xs text-[var(--text-muted)] ${
            borderless
              ? 'bg-[var(--surface-raised)]/55'
              : 'border-t border-[var(--border)] bg-[var(--bg)]'
          }`}
        >
          {frame.caption}
        </div>
      </div>
    </div>
  );
}
