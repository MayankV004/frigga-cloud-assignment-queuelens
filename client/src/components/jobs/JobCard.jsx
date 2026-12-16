import { formatDateTime } from '../../lib/formatters.js';
import { JobStatusBadge } from './JobStatusBadge.jsx';
import { JobTypeBadge } from './JobTypeBadge.jsx';
import { PriorityBadge } from './PriorityBadge.jsx';

export function JobCard({ job, onSelect }) {
  return (
    <article className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelect(job.id)}
          className="text-left text-sm font-semibold text-[var(--text)] hover:text-[var(--focus)] hover:underline cursor-pointer break-words"
        >
          {job.name}
        </button>
        <JobStatusBadge status={job.status} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <JobTypeBadge type={job.type} />
        <PriorityBadge priority={job.priority} />
      </div>

      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-[var(--text-muted)]">Attempts</dt>
          <dd className="text-[var(--text)]">
            {job.attemptsMade}/{job.maxAttempts} (Gen {job.retryGeneration})
          </dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Created</dt>
          <dd className="text-[var(--text)]">{formatDateTime(job.createdAt)}</dd>
        </div>
      </dl>
    </article>
  );
}
