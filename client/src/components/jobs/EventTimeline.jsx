import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { RelativeTime } from '../ui/RelativeTime.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';

const MotionLi = m.li;

const EVENT_ACCENTS = {
  JOB_CREATED: 'bg-[var(--text-subtle)]',
  JOB_CLAIMED: 'bg-[var(--status-active-border)]',
  JOB_COMPLETED: 'bg-[var(--status-completed-border)]',
  JOB_FAILED: 'bg-[var(--status-dead-border)]',
  RETRY_SCHEDULED: 'bg-[var(--status-queued-border)]',
  JOB_MOVED_TO_DLQ: 'bg-[var(--status-dead-border)]',
  LEASE_EXPIRED: 'bg-[var(--status-queued-border)]',
  MANUAL_RETRY: 'bg-[var(--accent)]',
};

export function EventTimeline({ events = [], loading = false }) {
  const shouldReduceMotion = useReducedMotion();

  if (loading) {
    return <Skeleton variant="row" count={4} />;
  }

  if (events.length === 0) {
    return (
      <p role="status" className="text-sm text-[var(--text-muted)]">
        No execution events recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-[var(--border)] pl-5">
      <AnimatePresence initial={false}>
        {events.map((event) => (
          <MotionLi
            key={event.id}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
            }
            className="relative pb-3 border-b border-[var(--border)] last:border-b-0 last:pb-0"
          >
            <span
              aria-hidden="true"
              className={`absolute -left-[24.5px] top-1.5 h-2 w-2 rounded-full ring-4 ring-[var(--surface)] ${
                EVENT_ACCENTS[event.eventType] || 'bg-[var(--text-muted)]'
              }`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-[var(--text)]">
                  {event.eventType}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-subtle)]">
                  Attempt {event.attempt} · Gen {event.generation}
                </span>
              </div>
              <RelativeTime
                value={event.createdAt}
                className="text-xs text-[var(--text-subtle)]"
              />
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-muted)] break-words">
              {event.message}
            </p>
          </MotionLi>
        ))}
      </AnimatePresence>
    </ol>
  );
}
