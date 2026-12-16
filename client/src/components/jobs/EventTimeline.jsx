import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { RelativeTime } from '../ui/RelativeTime.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';

const MotionLi = m.li;

const EVENT_ACCENTS = {
  JOB_CREATED: 'bg-[var(--text-muted)]',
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
    <ol className="relative space-y-3 border-l border-[var(--border)] pl-5">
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
            className="relative"
          >
            <span
              aria-hidden="true"
              className={`absolute -left-[25px] top-3.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--surface)] ${
                EVENT_ACCENTS[event.eventType] || 'bg-[var(--text-muted)]'
              }`}
            />
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--text)]">
                  {event.eventType}
                </span>
                <RelativeTime
                  value={event.createdAt}
                  className="text-xs text-[var(--text-subtle)]"
                />
              </div>
              <p className="text-sm text-[var(--text)] break-words">
                {event.message}
              </p>
              <p className="font-mono text-xs tabular-nums text-[var(--text-subtle)]">
                Attempt {event.attempt} · Generation {event.generation}
              </p>
            </div>
          </MotionLi>
        ))}
      </AnimatePresence>
    </ol>
  );
}
