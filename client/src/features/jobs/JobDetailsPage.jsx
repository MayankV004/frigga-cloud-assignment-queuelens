import { useEffect, useId, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, RefreshCw, RotateCcw } from 'lucide-react';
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
import { RefetchIndicator } from '../../components/ui/RefetchIndicator.jsx';
import { RelativeTime } from '../../components/ui/RelativeTime.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useToast } from '../../hooks/useToast.js';
import { queryKeys } from '../../lib/queryKeys.js';
import {
  fetchJobById,
  fetchJobEvents,
  retryDeadJob,
} from './jobsApi.js';
import { RetryConfirmationDialog } from './RetryConfirmationDialog.jsx';

const DETAIL_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'payload', label: 'Payload' },
  { id: 'result', label: 'Result / Error' },
];

export function JobDetailsPage() {
  const { jobId } = useParams();
  const tabsId = useId();
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [retryOpen, setRetryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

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
      setCopiedId(true);
      showToast({ type: 'info', message: 'Job ID copied.' });
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      showToast({ type: 'error', message: 'Could not copy Job ID.' });
    }
  };

  if (jobQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton variant="panel" />
        <Skeleton variant="table" count={4} />
      </div>
    );
  }

  if (jobQuery.isError || !job) {
    return (
      <div className="space-y-4">
        <Link
          to="/jobs"
          className="inline-block text-sm font-medium text-[var(--accent)] hover:underline"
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
  const isRefreshing =
    (jobQuery.isFetching && !jobQuery.isLoading) ||
    (eventsQuery.isFetching && !eventsQuery.isLoading);

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-[var(--text-subtle)]"
          >
            <Link
              to="/jobs"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              Jobs
            </Link>{' '}
            <span aria-hidden="true">/</span> <span>Job details</span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-[22px] font-medium tracking-tight text-[var(--text)] break-words">
              {job.name}
            </h1>
            <JobStatusBadge status={job.status} />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="font-mono text-[var(--text-subtle)] break-all">
              {job.id}
            </span>
            <button
              type="button"
              onClick={handleCopyId}
              aria-label="Copy job ID"
              className="ql-press inline-flex min-h-7 items-center gap-1 rounded-[var(--radius-sm)] px-1.5 py-0.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--surface-raised)] cursor-pointer"
            >
              {copiedId ? (
                <Check
                  aria-hidden="true"
                  className="h-3 w-3 text-[var(--status-completed-fg)]"
                />
              ) : (
                <Copy aria-hidden="true" className="h-3 w-3" />
              )}
              <span>{copiedId ? 'Copied' : 'Copy'}</span>
            </button>
            <JobTypeBadge type={job.type} />
            <PriorityBadge priority={job.priority} />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <RefetchIndicator active={isRefreshing} />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void jobQuery.refetch();
              void eventsQuery.refetch();
            }}
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </Button>

          {job.status === 'dead' && (
            <Button
              variant="primary"
              size="sm"
              loading={retryMutation.isPending}
              onClick={() => setRetryOpen(true)}
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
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

      <section
        aria-label="Job metadata"
        className="grid grid-cols-1 gap-4 border-y border-[var(--border)] py-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="sm:col-span-2 lg:col-span-1">
          <AttemptsIndicator
            attemptsMade={job.attemptsMade}
            maxAttempts={job.maxAttempts}
            generation={job.retryGeneration}
          />
        </div>
        <div>
          <p className="text-xs text-[var(--text-subtle)]">Created</p>
          <p className="mt-1 text-[13px] text-[var(--text)]">
            <RelativeTime value={job.createdAt} />
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-subtle)]">Started</p>
          <p className="mt-1 text-[13px] text-[var(--text)]">
            <RelativeTime value={job.startedAt} />
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-subtle)]">Completed</p>
          <p className="mt-1 text-[13px] text-[var(--text)]">
            <RelativeTime value={job.completedAt} />
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div
          role="tablist"
          aria-label="Job data views"
          className="flex flex-wrap gap-4 border-b border-[var(--border)]"
          onKeyDown={(event) => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
              return;
            }
            event.preventDefault();
            const currentIdx = DETAIL_TABS.findIndex((t) => t.id === activeTab);
            const delta = event.key === 'ArrowRight' ? 1 : -1;
            const nextTab =
              DETAIL_TABS[
                (currentIdx + delta + DETAIL_TABS.length) % DETAIL_TABS.length
              ];
            setActiveTab(nextTab.id);
            document.getElementById(`${tabsId}-tab-${nextTab.id}`)?.focus();
          }}
        >
          {DETAIL_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`${tabsId}-tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={`${tabsId}-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`ql-press -mb-px min-h-9 border-b-2 pb-2 text-[13px] font-medium cursor-pointer ${
                  selected
                    ? 'border-[var(--accent)] text-[var(--text)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div
            id={`${tabsId}-panel-overview`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-tab-overview`}
            className="space-y-5"
          >
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
              <div>
                <dt className="text-xs text-[var(--text-subtle)]">Run at</dt>
                <dd className="mt-0.5 text-[13px] text-[var(--text)]">
                  <RelativeTime value={job.runAt} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-subtle)]">
                  Backoff base
                </dt>
                <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text)]">
                  {job.backoffMs} ms
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-subtle)]">
                  Idempotency key
                </dt>
                <dd className="mt-0.5 font-mono text-xs text-[var(--text)] break-all">
                  {job.idempotencyKey || 'None'}
                </dd>
              </div>
            </dl>
            <ResultViewer result={job.result} error={job.lastError} />
          </div>
        )}

        {activeTab === 'payload' && (
          <div
            id={`${tabsId}-panel-payload`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-tab-payload`}
          >
            <PayloadViewer payload={job.payload} />
          </div>
        )}

        {activeTab === 'result' && (
          <div
            id={`${tabsId}-panel-result`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-tab-result`}
          >
            <ResultViewer result={job.result} error={job.lastError} />
          </div>
        )}
      </section>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-medium text-[var(--text)]">
            Execution history
          </h2>
          <span className="font-mono text-xs tabular-nums text-[var(--text-subtle)]">
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </span>
        </div>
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
