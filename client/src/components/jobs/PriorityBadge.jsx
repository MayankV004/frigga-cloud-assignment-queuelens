import { formatPriority } from '../../lib/formatters.js';

export function PriorityBadge({ priority }) {
  const emphasis =
    priority >= 4
      ? 'text-[#fbbf24] border-[#78350f] bg-[#2a1f0b]'
      : priority <= 2
        ? 'text-[var(--text-muted)] border-[var(--border)] bg-[var(--bg)]'
        : 'text-[var(--text)] border-[var(--border)] bg-[var(--surface-raised)]';

  return (
    <span
      className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-xs font-medium ${emphasis}`}
    >
      {formatPriority(priority)}
    </span>
  );
}
