import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber.jsx';
import { getJobStatusConfig } from '../../lib/jobStatus.js';

const SUBTEXT = {
  queued: 'waiting in queue',
  active: 'running right now',
  completed: 'finished runs',
  dead: 'in dead-letter queue',
};

export function StatCard({ label, value, status, href }) {
  const { borderAccentColor } = getJobStatusConfig(status);
  const sublabel = SUBTEXT[status] || '';

  const content = (
    <div className="ql-press group px-4 py-4 first:pl-0 transition-colors duration-[var(--dur-fast)] hover:bg-[var(--bg)]/70">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-muted)]">
          <span
            aria-hidden="true"
            style={{ backgroundColor: borderAccentColor }}
            className="h-1.5 w-1.5 rounded-full"
          />
          <span>{label}</span>
        </span>
        {href && (
          <ArrowUpRight
            aria-hidden="true"
            className="h-3.5 w-3.5 text-[var(--text-subtle)] opacity-0 transition-opacity duration-[var(--dur-fast)] group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        )}
      </div>

      <div className="mt-2 flex items-baseline gap-2">
        <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text)]">
          <AnimatedNumber value={value} />
        </p>
        {sublabel && (
          <span className="truncate text-xs text-[var(--text-subtle)]">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link to={href} className="block focus-visible:rounded-[var(--radius-sm)]">
        {content}
      </Link>
    );
  }

  return content;
}
