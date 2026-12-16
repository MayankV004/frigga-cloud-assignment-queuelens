import { Button } from '../ui/Button.jsx';

export function JobFilters({ filters, onChange, onClear }) {
  const hasActiveFilters = Boolean(
    filters.status ||
      filters.type ||
      filters.priority ||
      (filters.sort && filters.sort !== 'createdAt_desc')
  );

  const selectClass =
    'min-h-10 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]';

  return (
    <div role="search" aria-label="Filter jobs">
      <div className="flex flex-wrap items-end gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="space-y-1">
          <label
            htmlFor="filter-status"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Status
          </label>
          <select
            id="filter-status"
            value={filters.status || ''}
            onChange={(e) => onChange({ status: e.target.value || undefined })}
            className={selectClass}
          >
            <option value="">All</option>
            <option value="queued">Queued</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="dead">Dead</option>
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-type"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Type
          </label>
          <select
            id="filter-type"
            value={filters.type || ''}
            onChange={(e) => onChange({ type: e.target.value || undefined })}
            className={selectClass}
          >
            <option value="">All</option>
            <option value="SEND_EMAIL">SEND_EMAIL</option>
            <option value="GENERATE_REPORT">GENERATE_REPORT</option>
            <option value="RESIZE_IMAGE">RESIZE_IMAGE</option>
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-priority"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Priority
          </label>
          <select
            id="filter-priority"
            value={filters.priority ? String(filters.priority) : ''}
            onChange={(e) =>
              onChange({
                priority: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className={selectClass}
          >
            <option value="">All</option>
            <option value="5">5 · Critical</option>
            <option value="4">4 · High</option>
            <option value="3">3 · Normal</option>
            <option value="2">2 · Low</option>
            <option value="1">1 · Lowest</option>
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-sort"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Sort
          </label>
          <select
            id="filter-sort"
            value={filters.sort || 'createdAt_desc'}
            onChange={(e) => onChange({ sort: e.target.value })}
            className={selectClass}
          >
            <option value="createdAt_desc">Newest first</option>
            <option value="createdAt_asc">Oldest first</option>
            <option value="priority_desc">Highest priority</option>
            <option value="runAt_asc">Next run time</option>
          </select>
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="md" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
