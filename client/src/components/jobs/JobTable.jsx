import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { RelativeTime } from '../ui/RelativeTime.jsx';
import {
  TableCell,
  TableContainer,
  TableHeader,
  TableHeaderCell,
} from '../ui/Table.jsx';
import { JobCard } from './JobCard.jsx';
import { JobStatusBadge } from './JobStatusBadge.jsx';
import { JobTypeBadge } from './JobTypeBadge.jsx';
import { PriorityBadge } from './PriorityBadge.jsx';

const MotionTr = m.tr;

export function JobTable({
  jobs,
  onSelect,
  caption = 'Background jobs',
  compact = false,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <>
      <div className="border-t border-[var(--border)] sm:hidden">
        <AnimatePresence initial={false}>
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} onSelect={onSelect} />
          ))}
        </AnimatePresence>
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
                Run at
              </TableHeaderCell>
            )}
          </tr>
        </TableHeader>
        <tbody className="divide-y divide-[var(--border)]">
          <AnimatePresence initial={false}>
            {jobs.map((job) => (
              <MotionTr
                key={job.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                }
                className="h-11 transition-colors duration-[var(--dur-fast)] hover:bg-[var(--bg)]"
              >
                <TableCell className="font-medium text-[var(--text)]">
                  <button
                    type="button"
                    onClick={() => onSelect(job.id)}
                    className="text-left text-[13px] font-medium hover:text-[var(--accent)] hover:underline cursor-pointer"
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
                <TableCell className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {job.attemptsMade}/{job.maxAttempts}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-xs text-[var(--text-subtle)]">
                  <RelativeTime value={job.createdAt} />
                </TableCell>
                {!compact && (
                  <TableCell className="hidden xl:table-cell text-xs text-[var(--text-subtle)]">
                    <RelativeTime value={job.runAt} />
                  </TableCell>
                )}
              </MotionTr>
            ))}
          </AnimatePresence>
        </tbody>
      </TableContainer>
    </>
  );
}
