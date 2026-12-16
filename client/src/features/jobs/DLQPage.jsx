import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { JobStatusBadge } from '../../components/jobs/JobStatusBadge.jsx';
import { JobTypeBadge } from '../../components/jobs/JobTypeBadge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDateTime } from '../../lib/formatters.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { fetchJobs, retryDeadJob } from './jobsApi.js';
import { RetryConfirmationDialog } from './RetryConfirmationDialog.jsx';

const DLQ_FILTERS = {
  status: 'dead',
  page: 1,
  limit: 20,
  sort: 'createdAt_desc',
};

export function DLQPage() {
  useDocumentTitle('Dead Letter Queue');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();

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
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
            {total} dead {total === 1 ? 'job' : 'jobs'}
          </span>
        }
      />

      {dlqQuery.isLoading ? (
        <Skeleton variant="row" count={4} />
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
        <div className="space-y-3">
          {jobs.map((job) => (
            <article
              key={job.id}
              className="flex flex-col gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/jobs/${job.id}`}
                    className="text-sm font-semibold text-[var(--text)] hover:text-[var(--focus)] hover:underline"
                  >
                    {job.name}
                  </Link>
                  <JobStatusBadge status={job.status} />
                  <JobTypeBadge type={job.type} />
                </div>
                <p className="font-mono text-xs text-[var(--danger)] break-words">
                  {job.lastError || 'Exhausted maximum attempts.'}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Attempts: {job.attemptsMade}/{job.maxAttempts} · Gen{' '}
                  {job.retryGeneration} · Created {formatDateTime(job.createdAt)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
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
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                  <span>Retry</span>
                </Button>
              </div>
            </article>
          ))}
        </div>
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
