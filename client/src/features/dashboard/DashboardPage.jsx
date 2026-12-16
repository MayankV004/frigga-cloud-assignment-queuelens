import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Plus } from 'lucide-react';
import { JobTable } from '../../components/jobs/JobTable.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { formatSuccessRate } from '../../lib/formatters.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { CreateJobDialog } from '../jobs/CreateJobDialog.jsx';
import { fetchJobs } from '../jobs/jobsApi.js';
import { fetchDashboardStats } from './dashboardApi.js';
import { StatCard } from './StatCard.jsx';

const RECENT_FILTERS = { limit: 5, page: 1, sort: 'createdAt_desc' };

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);

  const statsQuery = useQuery({
    queryKey: queryKeys.dashboard.stats,
    queryFn: fetchDashboardStats,
    refetchInterval: 5000,
  });

  const recentJobsQuery = useQuery({
    queryKey: queryKeys.jobs.list(RECENT_FILTERS),
    queryFn: () => fetchJobs(RECENT_FILTERS),
    refetchInterval: 5000,
  });

  const stats = statsQuery.data;
  const recentJobs = recentJobsQuery.data?.jobs ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Queue overview"
        description="Live per-user counts and recent background job activity."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Create job</span>
          </Button>
        }
      />

      {statsQuery.isError && !stats && (
        <ErrorState
          title="Could not load queue statistics"
          message="Could not load dashboard metrics. Try again."
          onRetry={() => statsQuery.refetch()}
        />
      )}

      {statsQuery.isLoading ? (
        <Skeleton variant="card" count={4} />
      ) : (
        stats && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Queued"
                value={stats.queued}
                status="queued"
                href="/jobs?status=queued"
              />
              <StatCard
                label="Active"
                value={stats.active}
                status="active"
                href="/jobs?status=active"
              />
              <StatCard
                label="Completed"
                value={stats.completed}
                status="completed"
                href="/jobs?status=completed"
              />
              <StatCard
                label="Dead"
                value={stats.dead}
                status="dead"
                href="/jobs?status=dead"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">Success rate:</span>
                <span className="font-semibold text-[var(--text)]">
                  {formatSuccessRate(stats.successRate)}
                </span>
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                {stats.successRate === null
                  ? 'No completed or dead jobs yet'
                  : 'Completed vs. dead jobs'}
              </span>
            </div>
          </div>
        )
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--text)]">
            Recent jobs
          </h2>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--focus)] hover:underline"
          >
            <span>View all</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        {recentJobsQuery.isLoading ? (
          <Skeleton variant="row" count={3} />
        ) : recentJobsQuery.isError && recentJobs.length === 0 ? (
          <ErrorState
            title="Could not load recent jobs"
            message="Could not load jobs. Try again."
            onRetry={() => recentJobsQuery.refetch()}
          />
        ) : recentJobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="No jobs yet — create a job to see its lifecycle."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create job</Button>
            }
          />
        ) : (
          <JobTable
            jobs={recentJobs}
            compact
            caption="Five most recent background jobs"
            onSelect={(jobId) => navigate(`/jobs/${jobId}`)}
          />
        )}
      </section>

      <CreateJobDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(job) => navigate(`/jobs/${job.id}`)}
      />
    </div>
  );
}
