import { JOB_STATUS_MAP } from '../../lib/jobStatus.js';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'queued', label: JOB_STATUS_MAP.queued.label, Icon: JOB_STATUS_MAP.queued.Icon },
  { value: 'active', label: JOB_STATUS_MAP.active.label, Icon: JOB_STATUS_MAP.active.Icon },
  { value: 'completed', label: JOB_STATUS_MAP.completed.label, Icon: JOB_STATUS_MAP.completed.Icon },
  { value: 'dead', label: JOB_STATUS_MAP.dead.label, Icon: JOB_STATUS_MAP.dead.Icon },
];

export function JobFilters({ filters, onChange, onClear }) {
  const hasActiveFilters = Boolean(
    filters.status ||
      filters.type ||
      filters.priority ||
      (filters.sort && filters.sort !== 'createdAt_desc')
  );

  const activeStatus = filters.status || '';

  return (
    <div
      role="search"
      aria-label="Filter jobs"
      className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="space-y-1.5 min-w-0">
        <span
          id="filter-status-label"
          className="block text-xs font-medium text-[var(--text-subtle)]"
        >
          Status
        </span>
        <div
          role="group"
          aria-labelledby="filter-status-label"
          className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[var(--radius-md)] bg-[var(--bg)] p-0.5 border border-[var(--border)]"
        >
          {STATUS_OPTIONS.map((opt) => {
            const selected = activeStatus === opt.value;
            const Icon = opt.Icon;
            return (
              <button
                key={opt.value || 'all'}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ status: opt.value || undefined })}
                className={`ql-press inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium cursor-pointer ${
                  selected
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0"
                    style={
                      opt.value
                        ? { color: JOB_STATUS_MAP[opt.value]?.accentColor }
                        : undefined
                    }
                  />
                )}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end">
        <div className="space-y-1">
          <label
            htmlFor="filter-type"
            className="block text-[11px] font-medium text-[var(--text-subtle)]"
          >
            Type
          </label>
          <Select
            id="filter-type"
            mono
            value={filters.type || ''}
            onChange={(e) => onChange({ type: e.target.value || undefined })}
          >
            <option value="">All types</option>
            <option value="SEND_EMAIL">SEND_EMAIL</option>
            <option value="GENERATE_REPORT">GENERATE_REPORT</option>
            <option value="RESIZE_IMAGE">RESIZE_IMAGE</option>
          </Select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-priority"
            className="block text-[11px] font-medium text-[var(--text-subtle)]"
          >
            Priority
          </label>
          <Select
            id="filter-priority"
            value={filters.priority ? String(filters.priority) : ''}
            onChange={(e) =>
              onChange({
                priority: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          >
            <option value="">All priorities</option>
            <option value="5">5 · Critical</option>
            <option value="4">4 · High</option>
            <option value="3">3 · Normal</option>
            <option value="2">2 · Low</option>
            <option value="1">1 · Lowest</option>
          </Select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="filter-sort"
            className="block text-[11px] font-medium text-[var(--text-subtle)]"
          >
            Sort
          </label>
          <Select
            id="filter-sort"
            value={filters.sort || 'createdAt_desc'}
            onChange={(e) => onChange({ sort: e.target.value })}
          >
            <option value="createdAt_desc">Newest first</option>
            <option value="createdAt_asc">Oldest first</option>
            <option value="priority_desc">Highest priority</option>
            <option value="runAt_asc">Next run time</option>
          </Select>
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
