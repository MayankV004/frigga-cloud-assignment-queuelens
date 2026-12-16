import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, RefreshCw, RotateCcw } from 'lucide-react';
import { AttemptsIndicator } from '../../components/jobs/AttemptsIndicator.jsx';
import { EventTimeline } from '../../components/jobs/EventTimeline.jsx';
import { JobStatusBadge } from '../../components/jobs/JobStatusBadge.jsx';
import { JobTypeBadge } from '../../components/jobs/JobTypeBadge.jsx';
import { PayloadViewer } from '../../components/jobs/PayloadViewer.jsx';
import { PriorityBadge } from '../../components/jobs/PriorityBadge.jsx';
import { ResultViewer } from '../../components/jobs/ResultViewer.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDateTime } from '../../lib/formatters.js';
import { queryKeys } from '../../lib/queryKeys.js';
import {
  fetchJobById,
  fetchJobEvents,
  retryDeadJob,
} from './jobsApi.js';
import { RetryConfirmationDialog } from './RetryConfirmationDialog.jsx';

export function JobDetailsPage() {
  const { jobId } = useParams();
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [retryOpen, setRetryOpen] = useState(false);

  const jobQuery = useQuery({
    queryKey: queryKeys.jobs.detail(jobId),
    queryFn: () => fetchJobById(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'queued' || status === 'active' ? 3000 : false;
    },
  });

  const eventsQuery = useQuery({
    queryKey: queryKeys.jobs.events(jobId),
    queryFn: () => fetchJobEvents(jobId),
    enabled: Boolean(jobQuery.data),
    refetchInterval: () => {
      const status = jobQuery.data?.status;
      return status === 'queued' || status === 'active' ? 3000 : false;
    },
  });

  const jobUpdatedAt = jobQuery.data?.updatedAt;
  useEffect(() => {
    if (jobUpdatedAt) {
      void qc.invalidateQueries({ queryKey: queryKeys.jobs.events(jobId) });
    }
  }, [qc, jobId, jobUpdatedAt]);

  const retryMutation = useMutation({
    mutationFn: () => retryDeadJob(jobId),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.jobs.detail(jobId) }),
        qc.invalidateQueries({ queryKey: queryKeys.jobs.events(jobId) }),
        qc.invalidateQueries({ queryKey: queryKeys.jobs.all }),
        qc.invalidateQueries({ queryKey: queryKeys.dashboard.stats }),
      ]);
      setRetryOpen(false);
      showToast({
        type: 'success',
        message: 'Dead job requeued into a new retry generation.',
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        message: err?.message || 'Could not retry job.',
      });
    },
  });

  const job = jobQuery.data;
  useDocumentTitle(job ? job.name : 'Job details');

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(jobId);
      showToast({ type: 'info', message: 'Job ID copied.' });
    } catch {
      showToast({ type: 'error', message: 'Could not copy Job ID.' });
    }
  };

  if (jobQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton variant="row" count={4} />
      </div>
    );
  }

  if (jobQuery.isError || !job) {
    return (
      <div className="space-y-4">
        <Link
          to="/jobs"
          className="inline-block text-sm text-[var(--focus)] hover:underline"
        >
          ← Back to Jobs
        </Link>
        <ErrorState
          title="Could not load job details"
          message={
            jobQuery.error?.status === 404
              ? 'This job does not exist or is not accessible by your account.'
              : 'Could not load job details. Try again.'
          }
          onRetry={
            jobQuery.error?.status === 404
              ? undefined
              : () => jobQuery.refetch()
          }
        />
      </div>
    );
  }

  const events = eventsQuery.data?.events ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2 min-w-0">
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--text-muted)]">
            <Link to="/jobs" className="hover:underline text-[var(--focus)]">
              Jobs
            </Link>{' '}
            / <span>Job details</span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text)] break-words">
              {job.name}
            </h1>
            <JobStatusBadge status={job.status} />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-mono">Job ID: {job.id}</span>
            <button
              type="button"
              onClick={handleCopyId}
              aria-label="Copy job ID"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[var(--focus)] hover:bg-[var(--surface-raised)] cursor-pointer"
            >
              <Copy aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Copy</span>
            </button>
            <JobTypeBadge type={job.type} />
            <PriorityBadge priority={job.priority} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void jobQuery.refetch();
              void eventsQuery.refetch();
            }}
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            <span>Refresh</span>
          </Button>

          {job.status === 'dead' && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setRetryOpen(true)}
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              <span>Retry job</span>
            </Button>
          )}
        </div>
      </div>

      {job.status === 'active' && (
        <InlineAlert tone="info">
          This job is currently processing on worker{' '}
          <span className="font-mono">{job.lockedBy || 'unknown'}</span>.
        </InlineAlert>
      )}

      <section className="grid grid-cols-1 gap-4 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <AttemptsIndicator
            attemptsMade={job.attemptsMade}
            maxAttempts={job.maxAttempts}
            generation={job.retryGeneration}
          />
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Created</p>
          <p className="mt-1 text-sm text-[var(--text)]">
            {formatDateTime(job.createdAt)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Started</p>
          <p className="mt-1 text-sm text-[var(--text)]">
            {formatDateTime(job.startedAt)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Completed</p>
          <p className="mt-1 text-sm text-[var(--text)]">
            {formatDateTime(job.completedAt)}
          </p>
        </div>
      </section>

      <section className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
        <div
          role="tablist"
          aria-label="Job data views"
          className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3"
        >
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'payload', label: 'Payload' },
            { id: 'result', label: 'Result / Error' },
          ].map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-[6px] px-3 py-1.5 text-sm font-medium cursor-pointer ${
                  selected
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Run at</dt>
                <dd className="text-[var(--text)]">
                  {formatDateTime(job.runAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">
                  Backoff base
                </dt>
                <dd className="text-[var(--text)]">{job.backoffMs} ms</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">
                  Idempotency key
                </dt>
                <dd className="font-mono text-xs text-[var(--text)] break-all">
                  {job.idempotencyKey || '—'}
                </dd>
              </div>
            </dl>
            <ResultViewer result={job.result} error={job.lastError} />
          </div>
        )}

        {activeTab === 'payload' && <PayloadViewer payload={job.payload} />}

        {activeTab === 'result' && (
          <ResultViewer result={job.result} error={job.lastError} />
        )}
      </section>

      <section className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text)]">
          Execution history
        </h2>
        <EventTimeline events={events} loading={eventsQuery.isLoading} />
      </section>

      <RetryConfirmationDialog
        open={retryOpen}
        onClose={() => setRetryOpen(false)}
        onConfirm={() => retryMutation.mutate()}
        loading={retryMutation.isPending}
        jobName={job.name}
      />
    </div>
  );
}
