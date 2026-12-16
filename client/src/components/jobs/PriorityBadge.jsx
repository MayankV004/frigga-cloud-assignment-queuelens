import { formatPriority } from '../../lib/formatters.js';

export function PriorityBadge({ priority }) {
  const dotColor =
    priority >= 4
      ? 'bg-[var(--status-queued-border)]'
      : priority === 3
        ? 'bg-[var(--text-muted)]'
        : 'bg-[var(--border-strong)]';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      <span>{formatPriority(priority)}</span>
    </span>
  );
}
