import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { JobFilters } from '../../components/jobs/JobFilters.jsx';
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
import { CreateJobDialog } from './CreateJobDialog.jsx';
import { fetchJobs } from './jobsApi.js';

const PAGE_LIMIT = 10;

export function JobsPage() {
  useDocumentTitle('Jobs');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);

  const filters = {
    status: searchParams.get('status') || undefined,
    type: searchParams.get('type') || undefined,
    priority: searchParams.get('priority')
      ? Number(searchParams.get('priority'))
      : undefined,
    sort: searchParams.get('sort') || 'createdAt_desc',
    page: Math.max(1, Number(searchParams.get('page') || 1)),
    limit: PAGE_LIMIT,
  };

  const jobsQuery = useQuery({
    queryKey: queryKeys.jobs.list(filters),
    queryFn: () => fetchJobs(filters),
    refetchInterval: 5000,
  });

  const updateFilters = (patch) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, val] of Object.entries(patch)) {
      if (val === undefined || val === null || val === '') {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    }
    if (!Object.hasOwn(patch, 'page')) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const jobs = jobsQuery.data?.jobs ?? [];
  const total = jobsQuery.data?.meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const hasAnyFilter = Boolean(
    filters.status ||
      filters.type ||
      filters.priority ||
      filters.sort !== 'createdAt_desc'
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Jobs"
        description="Track, filter, and inspect background work."
        actions={
          <>
            <RefetchIndicator
              active={jobsQuery.isFetching && !jobsQuery.isLoading}
            />
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>Create job</span>
            </Button>
          </>
        }
      />

      <JobFilters
        filters={filters}
        onChange={updateFilters}
        onClear={clearFilters}
      />

      {jobsQuery.isLoading ? (
        <Skeleton variant="table" count={6} />
      ) : jobsQuery.isError && jobs.length === 0 ? (
        <ErrorState
          title="Could not load jobs"
          message="Could not load jobs. Try again."
          onRetry={() => jobsQuery.refetch()}
        />
      ) : jobs.length === 0 ? (
        hasAnyFilter ? (
          <EmptyState
            title="No matching jobs"
            description="No jobs match the selected filters."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No jobs yet"
            description="Submit a simulated background job to observe worker execution."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create job</Button>
            }
          />
        )
      ) : (
        <>
          <JobTable
            jobs={jobs}
            caption="Filtered list of background jobs"
            onSelect={(jobId) => navigate(`/jobs/${jobId}`)}
          />

          <Panel
            padding="sm"
            className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]"
          >
            <span className="font-mono tabular-nums">
              Showing {(filters.page - 1) * PAGE_LIMIT + 1}–
              {Math.min(filters.page * PAGE_LIMIT, total)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={filters.page <= 1}
                onClick={() => updateFilters({ page: filters.page - 1 })}
              >
                <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Prev</span>
              </Button>
              <span className="px-2 font-mono tabular-nums">
                Page {filters.page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={filters.page >= totalPages}
                onClick={() => updateFilters({ page: filters.page + 1 })}
              >
                <span>Next</span>
                <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Panel>
        </>
      )}

      <CreateJobDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(job) => navigate(`/jobs/${job.id}`)}
      />
    </div>
  );
}
