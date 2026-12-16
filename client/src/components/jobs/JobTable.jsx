import { formatDateTime } from '../../lib/formatters.js';
import {
  TableContainer,
  TableHeader,
  TableHeaderCell,
  TableRow,
  TableCell,
} from '../ui/Table.jsx';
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
  return (
    <>
      <div className="space-y-3 sm:hidden">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} onSelect={onSelect} />
        ))}
      </div>

      <TableContainer caption={caption} className="hidden sm:block">
        <TableHeader>
          <tr>
            <TableHeaderCell>Name</TableHeaderCell>
            <TableHeaderCell>Type</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
            {!compact && <TableHeaderCell>Priority</TableHeaderCell>}
            <TableHeaderCell>Attempts</TableHeaderCell>
            <TableHeaderCell className="hidden lg:table-cell">
              Created
            </TableHeaderCell>
            {!compact && (
              <TableHeaderCell className="hidden xl:table-cell">
                Run At
              </TableHeaderCell>
            )}
          </tr>
        </TableHeader>
        <tbody className="divide-y divide-[var(--border)]">
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell className="font-medium text-[var(--text)]">
                <button
                  type="button"
                  onClick={() => onSelect(job.id)}
                  className="text-left hover:text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {job.name}
                </button>
              </TableCell>
              <TableCell>
                <JobTypeBadge type={job.type} />
              </TableCell>
              <TableCell>
                <JobStatusBadge status={job.status} />
              </TableCell>
              {!compact && (
                <TableCell>
                  <PriorityBadge priority={job.priority} />
                </TableCell>
              )}
              <TableCell className="font-mono text-xs tabular-nums text-[var(--text)]">
                {job.attemptsMade}/{job.maxAttempts}
              </TableCell>
              <TableCell className="hidden lg:table-cell text-xs tabular-nums text-[var(--text-muted)]">
                {formatDateTime(job.createdAt)}
              </TableCell>
              {!compact && (
                <TableCell className="hidden xl:table-cell text-xs tabular-nums text-[var(--text-muted)]">
                  {formatDateTime(job.runAt)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </tbody>
      </TableContainer>
    </>
  );
}
