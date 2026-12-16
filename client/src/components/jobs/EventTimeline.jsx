import { formatDateTime } from '../../lib/formatters.js';
import { Skeleton } from '../ui/Skeleton.jsx';

const EVENT_ACCENTS = {
  JOB_CREATED: 'bg-[#a7b4ca]',
  JOB_CLAIMED: 'bg-[#60a5fa]',
  JOB_COMPLETED: 'bg-[#34d399]',
  JOB_FAILED: 'bg-[#fb7185]',
  RETRY_SCHEDULED: 'bg-[#fbbf24]',
  JOB_MOVED_TO_DLQ: 'bg-[#fb7185]',
  LEASE_EXPIRED: 'bg-[#fbbf24]',
  MANUAL_RETRY: 'bg-[#8faeff]',
};

export function EventTimeline({ events = [], loading = false }) {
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
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            aria-hidden="true"
            className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ${
              EVENT_ACCENTS[event.eventType] || 'bg-[var(--text-muted)]'
            }`}
          />
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[var(--text)]">
                {event.eventType}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {formatDateTime(event.createdAt)}
              </span>
            </div>
            <p className="text-sm text-[var(--text)] break-words">
              {event.message}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Attempt {event.attempt} · Generation {event.generation}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
