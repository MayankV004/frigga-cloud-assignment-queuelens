import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { m, useReducedMotion } from 'motion/react';
import { ArrowRight, Plus } from 'lucide-react';
import { JobTable } from '../../components/jobs/JobTable.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { RefetchIndicator } from '../../components/ui/RefetchIndicator.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { CreateJobDialog } from '../jobs/CreateJobDialog.jsx';
import { fetchJobs } from '../jobs/jobsApi.js';
import { fetchDashboardStats } from './dashboardApi.js';
import { StatCard } from './StatCard.jsx';

const RECENT_FILTERS = { limit: 5, page: 1, sort: 'createdAt_desc' };
const MotionDiv = m.div;

const STAT_GRID_VARIANTS = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.04,
    },
  },
};

const STAT_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
  },
};

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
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
  const isRefreshing =
    (statsQuery.isFetching && !statsQuery.isLoading) ||
    (recentJobsQuery.isFetching && !recentJobsQuery.isLoading);

  const finishedCount = (stats?.completed ?? 0) + (stats?.dead ?? 0);
  const completedShare =
    finishedCount > 0 ? ((stats?.completed ?? 0) / finishedCount) * 100 : 0;
  const deadShare =
    finishedCount > 0 ? ((stats?.dead ?? 0) / finishedCount) * 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Queue overview"
        description="Live per-user counts and recent background job activity."
        actions={
          <>
            <RefetchIndicator active={isRefreshing} />
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>Create job</span>
            </Button>
          </>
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
            <MotionDiv
              variants={STAT_GRID_VARIANTS}
              initial={shouldReduceMotion ? false : 'hidden'}
              animate="visible"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <MotionDiv variants={STAT_ITEM_VARIANTS}>
                <StatCard
                  label="Queued"
                  value={stats.queued}
                  status="queued"
                  href="/jobs?status=queued"
                />
              </MotionDiv>
              <MotionDiv variants={STAT_ITEM_VARIANTS}>
                <StatCard
                  label="Active"
                  value={stats.active}
                  status="active"
                  href="/jobs?status=active"
                />
              </MotionDiv>
              <MotionDiv variants={STAT_ITEM_VARIANTS}>
                <StatCard
                  label="Completed"
                  value={stats.completed}
                  status="completed"
                  href="/jobs?status=completed"
                />
              </MotionDiv>
              <MotionDiv variants={STAT_ITEM_VARIANTS}>
                <StatCard
                  label="Dead"
                  value={stats.dead}
                  status="dead"
                  href="/jobs?status=dead"
                />
              </MotionDiv>
            </MotionDiv>

            <Panel padding="sm" className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Success rate
                  </span>
                  {stats.successRate === null ? (
                    <span className="text-sm font-medium text-[var(--text-muted)]">
                      No finished jobs yet
                    </span>
                  ) : (
                    <span className="font-mono text-base font-semibold tabular-nums text-[var(--text)]">
                      {stats.successRate}%
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs tabular-nums text-[var(--text-subtle)]">
                  {stats.successRate === null
                    ? 'Waiting for completed or dead runs'
                    : `${stats.completed} completed · ${stats.dead} dead`}
                </span>
              </div>

              <div
                aria-hidden="true"
                className="flex h-2 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-raised)]"
              >
                {finishedCount > 0 && (
                  <>
                    <div
                      className="h-full bg-[var(--status-completed-border)] transition-[width] duration-[var(--dur-base)] ease-[var(--ease-out)]"
                      style={{ width: `${completedShare}%` }}
                    />
                    <div
                      className="h-full bg-[var(--status-dead-border)] transition-[width] duration-[var(--dur-base)] ease-[var(--ease-out)]"
                      style={{ width: `${deadShare}%` }}
                    />
                  </>
                )}
              </div>
            </Panel>
          </div>
        )
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
            Recent jobs
          </h2>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            <span>View all</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        {recentJobsQuery.isLoading ? (
          <Skeleton variant="table" count={5} />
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
