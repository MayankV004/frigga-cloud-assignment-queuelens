import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { getJobStatusConfig } from '../../lib/jobStatus.js';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber.jsx';

export function StatCard({ label, value, status, href }) {
  const { Icon, badgeClasses, accentColor, borderAccentColor } =
    getJobStatusConfig(status);

  const card = (
    <div
      style={{ borderTopColor: borderAccentColor }}
      className="ql-press group rounded-[var(--radius-lg)] border border-t-2 border-[var(--border)] bg-[var(--surface)] p-4 transition-[transform,background-color,border-color,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-out)] motion-safe:hover:-translate-y-0.5 hover:bg-[var(--surface-raised)] hover:shadow-[var(--shadow-sm)]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </span>
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border ${badgeClasses}`}
        >
          <Icon aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p
          style={{ color: accentColor }}
          className="font-mono text-3xl font-semibold tracking-tight tabular-nums"
        >
          <AnimatedNumber value={value} />
        </p>
        {href && (
          <ArrowUpRight
            aria-hidden="true"
            className="h-4 w-4 text-[var(--text-subtle)] opacity-0 transition-opacity duration-[var(--dur-fast)] group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link to={href} className="block rounded-[var(--radius-lg)]">
        {card}
      </Link>
    );
  }

  return card;
}
