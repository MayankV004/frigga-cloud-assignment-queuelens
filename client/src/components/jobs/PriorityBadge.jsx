import { formatPriority } from '../../lib/formatters.js';

export function PriorityBadge({ priority }) {
  const emphasis =
    priority >= 4
      ? 'border-[var(--status-queued-border)] bg-[var(--status-queued-bg)] text-[var(--status-queued-fg)]'
      : priority <= 2
        ? 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]'
        : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text)]';

  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap ${emphasis}`}
    >
      {formatPriority(priority)}
    </span>
  );
}
