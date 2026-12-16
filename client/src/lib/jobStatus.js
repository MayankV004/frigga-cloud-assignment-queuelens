import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  XOctagon,
} from 'lucide-react';

/**
 * Single source of truth for all job status labels, icons, and semantic color classes.
 * Adding a new status requires adding one entry here (and matching tokens if non-neutral).
 */
export const JOB_STATUS_MAP = Object.freeze({
  queued: {
    label: 'Queued',
    Icon: Clock,
    badgeClasses:
      'border-[var(--status-queued-border)] bg-[var(--status-queued-bg)] text-[var(--status-queued-fg)]',
    accentColor: 'var(--status-queued-fg)',
    borderAccentColor: 'var(--status-queued-border)',
    pulse: false,
    spin: false,
  },
  active: {
    label: 'Active',
    Icon: Loader2,
    badgeClasses:
      'border-[var(--status-active-border)] bg-[var(--status-active-bg)] text-[var(--status-active-fg)]',
    accentColor: 'var(--status-active-fg)',
    borderAccentColor: 'var(--status-active-border)',
    pulse: true,
    spin: true,
  },
  completed: {
    label: 'Completed',
    Icon: CheckCircle2,
    badgeClasses:
      'border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]',
    accentColor: 'var(--status-completed-fg)',
    borderAccentColor: 'var(--status-completed-border)',
    pulse: false,
    spin: false,
  },
  dead: {
    label: 'Dead',
    Icon: XOctagon,
    badgeClasses:
      'border-[var(--status-dead-border)] bg-[var(--status-dead-bg)] text-[var(--status-dead-fg)]',
    accentColor: 'var(--status-dead-fg)',
    borderAccentColor: 'var(--status-dead-border)',
    pulse: false,
    spin: false,
  },
  // Reserved neutral styles for future L-003 statuses (not yet persisted by backend).
  cancelled: {
    label: 'Cancelled',
    Icon: Ban,
    badgeClasses:
      'border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)]',
    accentColor: 'var(--status-neutral-fg)',
    borderAccentColor: 'var(--status-neutral-border)',
    pulse: false,
    spin: false,
  },
  paused: {
    label: 'Paused',
    Icon: PauseCircle,
    badgeClasses:
      'border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)]',
    accentColor: 'var(--status-neutral-fg)',
    borderAccentColor: 'var(--status-neutral-border)',
    pulse: false,
    spin: false,
  },
});

export const JOB_STATUS_LABELS = Object.freeze(
  Object.fromEntries(
    Object.entries(JOB_STATUS_MAP).map(([key, cfg]) => [key, cfg.label])
  )
);

export function getJobStatusConfig(status) {
  return JOB_STATUS_MAP[status] || JOB_STATUS_MAP.queued;
}
