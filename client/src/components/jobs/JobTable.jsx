import { useId } from 'react';
import { formatDateTime } from '../../lib/formatters.js';
import { JobCard } from './JobCard.jsx';
import { JobStatusBadge } from './JobStatusBadge.jsx';
import { JobTypeBadge } from './JobTypeBadge.jsx';
import { PriorityBadge } from './PriorityBadge.jsx';

export function JobTable({
  jobs,
  onSelect,
  caption = 'Background jobs',
  compact = false,
}) {
  const captionId = useId();

  return (
    <>
      <div className="space-y-3 sm:hidden">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} onSelect={onSelect} />
        ))}
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="hidden sm:block overflow-x-auto rounded-[10px] border border-[var(--border)] bg-[var(--surface)]"
      >
        <table className="w-full border-collapse text-left text-sm">
          <caption id={captionId} className="visually-hidden">
            {caption}
          </caption>
          <thead className="border-b border-[var(--border)] bg-[var(--surface-raised)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Name
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Type
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Status
              </th>
              {!compact && (
                <th scope="col" className="px-4 py-3 font-medium">
                  Priority
                </th>
              )}
              <th scope="col" className="px-4 py-3 font-medium">
                Attempts
              </th>
              <th scope="col" className="hidden lg:table-cell px-4 py-3 font-medium">
                Created
              </th>
              {!compact && (
                <th
                  scope="col"
                  className="hidden xl:table-cell px-4 py-3 font-medium"
                >
                  Run At
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {jobs.map((job) => (
              <tr
                key={job.id}
                className="h-14 hover:bg-[var(--surface-raised)]/60 transition-colors"
              >
                <td className="px-4 py-3 font-medium text-[var(--text)]">
                  <button
                    type="button"
                    onClick={() => onSelect(job.id)}
                    className="text-left hover:text-[var(--focus)] hover:underline cursor-pointer"
                  >
                    {job.name}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <JobTypeBadge type={job.type} />
                </td>
                <td className="px-4 py-3">
                  <JobStatusBadge status={job.status} />
                </td>
                {!compact && (
                  <td className="px-4 py-3">
                    <PriorityBadge priority={job.priority} />
                  </td>
                )}
                <td className="px-4 py-3 text-[var(--text)]">
                  {job.attemptsMade}/{job.maxAttempts}
                </td>
                <td className="hidden lg:table-cell px-4 py-3 text-xs text-[var(--text-muted)]">
                  {formatDateTime(job.createdAt)}
                </td>
                {!compact && (
                  <td className="hidden xl:table-cell px-4 py-3 text-xs text-[var(--text-muted)]">
                    {formatDateTime(job.runAt)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
