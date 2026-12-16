import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { AlertOctagon, RotateCcw } from 'lucide-react';
import { JobStatusBadge } from '../../components/jobs/JobStatusBadge.jsx';
import { JobTypeBadge } from '../../components/jobs/JobTypeBadge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { RefetchIndicator } from '../../components/ui/RefetchIndicator.jsx';
import { RelativeTime } from '../../components/ui/RelativeTime.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import {
  TableCell,
  TableContainer,
  TableHeader,
  TableHeaderCell,
} from '../../components/ui/Table.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useToast } from '../../hooks/useToast.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { fetchJobs, retryDeadJob } from './jobsApi.js';
import { RetryConfirmationDialog } from './RetryConfirmationDialog.jsx';

const DLQ_FILTERS = {
  status: 'dead',
  page: 1,
  limit: 20,
  sort: 'createdAt_desc',
};

const MotionTr = m.tr;
const MotionArticle = m.article;

export function DLQPage() {
  useDocumentTitle('Dead Letter Queue');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const [selectedJob, setSelectedJob] = useState(null);

  const dlqQuery = useQuery({
    queryKey: queryKeys.jobs.list(DLQ_FILTERS),
    queryFn: () => fetchJobs(DLQ_FILTERS),
    refetchInterval: 5000,
  });

  const retryMutation = useMutation({
    mutationFn: (jobId) => retryDeadJob(jobId),
    onSuccess: async (updated) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.jobs.all }),
        qc.invalidateQueries({ queryKey: queryKeys.dashboard.stats }),
      ]);
      setSelectedJob(null);
      showToast({
        type: 'success',
        message: `"${updated.name}" moved back to queued (Gen ${updated.retryGeneration}).`,
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        message: err?.message || 'Could not retry job.',
      });
    },
  });

  const jobs = dlqQuery.data?.jobs ?? [];
  const total = dlqQuery.data?.meta?.total ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dead Letter Queue"
        description="Jobs here exhausted their automatic attempts. Inspect the event history before retrying."
        actions={
          <>
            <RefetchIndicator
              active={dlqQuery.isFetching && !dlqQuery.isLoading}
            />
            <span className="rounded-full border border-[var(--status-dead-border)] bg-[var(--status-dead-bg)] px-3 py-1 font-mono text-xs font-medium tabular-nums text-[var(--status-dead-fg)]">
              {total} dead {total === 1 ? 'job' : 'jobs'}
            </span>
          </>
        }
      />

      <Panel
        tone="danger"
        padding="sm"
        className="flex items-start gap-3 text-[var(--status-dead-fg)]"
      >
        <AlertOctagon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="text-xs leading-relaxed">
          Manual retry increments <code className="font-semibold">retryGeneration</code>, resets attempt counters to{' '}
          <code className="font-semibold">0</code>, clears any demo failure threshold, and retains prior execution events.
        </p>
      </Panel>

      {dlqQuery.isLoading ? (
        <Skeleton variant="table" count={4} />
      ) : dlqQuery.isError && jobs.length === 0 ? (
        <ErrorState
          title="Could not load dead jobs"
          message="Could not load jobs. Try again."
          onRetry={() => dlqQuery.refetch()}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No dead jobs"
          description="Jobs that exhaust all automatic retries will appear here for inspection and manual retry."
          action={
            <Button variant="secondary" onClick={() => navigate('/jobs')}>
              View all jobs
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-3 sm:hidden">
            <AnimatePresence initial={false}>
              {jobs.map((job) => (
                <MotionArticle
                  key={job.id}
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
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/jobs/${job.id}`}
                        className="text-sm font-semibold text-[var(--text)] hover:text-[var(--accent)] hover:underline break-words"
                      >
                        {job.name}
                      </Link>
                      <JobStatusBadge status={job.status} />
                    </div>
                    <JobTypeBadge type={job.type} />
                    <p className="font-mono text-xs text-[var(--danger)] break-words">
                      {job.lastError || 'Exhausted maximum attempts.'}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-[var(--text-subtle)]">
                      {job.attemptsMade}/{job.maxAttempts} · Gen {job.retryGeneration} ·{' '}
                      <RelativeTime value={job.createdAt} />
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/jobs/${job.id}`)}
                      >
                        Inspect
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setSelectedJob(job)}
                      >
                        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </Button>
                    </div>
                  </Panel>
                </MotionArticle>
              ))}
            </AnimatePresence>
          </div>

          <TableContainer
            caption="Dead letter queue jobs"
            className="hidden sm:block"
          >
            <TableHeader>
              <tr>
                <TableHeaderCell>Job</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>Last error</TableHeaderCell>
                <TableHeaderCell>Attempts</TableHeaderCell>
                <TableHeaderCell className="hidden lg:table-cell">
                  Created
                </TableHeaderCell>
                <TableHeaderCell className="text-right">
                  Actions
                </TableHeaderCell>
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
                    className="h-12 transition-colors duration-[var(--dur-fast)] hover:bg-[var(--surface-hover)]/65"
                  >
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/jobs/${job.id}`}
                          className="font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
                        >
                          {job.name}
                        </Link>
                        <JobStatusBadge status={job.status} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <JobTypeBadge type={job.type} />
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <span className="line-clamp-2 font-mono text-xs text-[var(--danger)] break-words">
                        {job.lastError || 'Exhausted maximum attempts.'}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums text-[var(--text)] whitespace-nowrap">
                      {job.attemptsMade}/{job.maxAttempts} · Gen{' '}
                      {job.retryGeneration}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-[var(--text-muted)]">
                      <RelativeTime value={job.createdAt} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/jobs/${job.id}`)}
                        >
                          Inspect
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setSelectedJob(job)}
                        >
                          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Retry</span>
                        </Button>
                      </div>
                    </TableCell>
                  </MotionTr>
                ))}
              </AnimatePresence>
            </tbody>
          </TableContainer>
        </>
      )}

      {selectedJob && (
        <RetryConfirmationDialog
          open={Boolean(selectedJob)}
          onClose={() => !retryMutation.isPending && setSelectedJob(null)}
          onConfirm={() => retryMutation.mutate(selectedJob.id)}
          loading={retryMutation.isPending}
          jobName={selectedJob.name}
        />
      )}
    </div>
  );
}
