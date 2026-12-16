import { CheckCircle2, Clock, Loader2, XOctagon } from 'lucide-react';
import { JOB_STATUS_LABELS } from '../../lib/formatters.js';

const STATUS_CONFIG = {
  queued: {
    classes: 'border-[#78350f] bg-[#2a1f0b] text-[#fbbf24]',
    Icon: Clock,
  },
  active: {
    classes: 'border-[#1e3a8a] bg-[#132043] text-[#93c5fd]',
    Icon: Loader2,
  },
  completed: {
    classes: 'border-[#065f46] bg-[#0b261e] text-[#34d399]',
    Icon: CheckCircle2,
  },
  dead: {
    classes: 'border-[#881337] bg-[#2a1019] text-[#fb7185]',
    Icon: XOctagon,
  },
};

export function JobStatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.queued;
  const Icon = config.Icon;
  const label = JOB_STATUS_LABELS[status] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${config.classes}`}
    >
      <Icon
        aria-hidden="true"
        className={`h-3.5 w-3.5 ${status === 'active' ? 'animate-spin' : ''}`}
      />
      <span>{label}</span>
    </span>
  );
}
