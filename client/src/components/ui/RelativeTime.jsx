import { formatDateTime, formatRelativeTime } from '../../lib/formatters.js';

export function RelativeTime({ value, className = '' }) {
  if (!value) {
    return <span className={`tabular-nums text-[var(--text-subtle)] ${className}`}>Not set</span>;
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return <span className={`tabular-nums text-[var(--text-subtle)] ${className}`}>Invalid date</span>;
  }

  const absolute = formatDateTime(parsed);
  const relative = formatRelativeTime(parsed);

  return (
    <time
      dateTime={parsed.toISOString()}
      title={absolute}
      className={`tabular-nums ${className}`}
    >
      {relative}
    </time>
  );
}
