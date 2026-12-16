import { getJobStatusConfig } from '../../lib/jobStatus.js';

export function JobStatusBadge({ status }) {
  const { label, Icon, badgeClasses, pulse, spin } = getJobStatusConfig(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${badgeClasses}`}
    >
      {pulse && (
        <span
          aria-hidden="true"
          className="ql-status-pulse h-1.5 w-1.5 rounded-full bg-current"
        />
      )}
      <Icon
        aria-hidden="true"
        className={`h-3.5 w-3.5 shrink-0 ${spin ? 'animate-spin' : ''}`}
      />
      <span>{label}</span>
    </span>
  );
}
