import { Link } from 'react-router';

const ACCENT_MAP = {
  queued: 'text-[var(--warning)]',
  active: 'text-[#93c5fd]',
  completed: 'text-[var(--success)]',
  dead: 'text-[var(--danger)]',
};

export function StatCard({ label, value, status, href }) {
  const valueColor = ACCENT_MAP[status] || 'text-[var(--text)]';

  const content = (
    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:bg-[var(--surface-raised)]">
      <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </p>
      <p className={`mt-2 text-3xl font-semibold tabular-nums ${valueColor}`}>
        {value}
      </p>
    </div>
  );

  if (href) {
    return (
      <Link to={href} className="block rounded-[10px]">
        {content}
      </Link>
    );
  }

  return content;
}
