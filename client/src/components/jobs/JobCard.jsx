import { m, useReducedMotion } from 'motion/react';
import { Panel } from '../ui/Panel.jsx';
import { RelativeTime } from '../ui/RelativeTime.jsx';
import { JobStatusBadge } from './JobStatusBadge.jsx';
import { JobTypeBadge } from './JobTypeBadge.jsx';
import { PriorityBadge } from './PriorityBadge.jsx';

const MotionArticle = m.article;

export function JobCard({ job, onSelect }) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <MotionArticle
      initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? undefined : { opacity: 0 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
      }
    >
      <Panel padding="sm" className="space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onSelect(job.id)}
            className="min-h-10 text-left text-sm font-semibold text-[var(--text)] hover:text-[var(--accent)] hover:underline cursor-pointer break-words"
          >
            {job.name}
          </button>
          <JobStatusBadge status={job.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <JobTypeBadge type={job.type} />
          <PriorityBadge priority={job.priority} />
        </div>

        <dl className="grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-2.5 text-xs">
          <div>
            <dt className="text-[var(--text-subtle)]">Attempts</dt>
            <dd className="mt-0.5 font-mono tabular-nums text-[var(--text)]">
              {job.attemptsMade}/{job.maxAttempts} (Gen {job.retryGeneration})
            </dd>
          </div>
          <div>
            <dt className="text-[var(--text-subtle)]">Created</dt>
            <dd className="mt-0.5 text-[var(--text)]">
              <RelativeTime value={job.createdAt} />
            </dd>
          </div>
        </dl>
      </Panel>
    </MotionArticle>
  );
}
