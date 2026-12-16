import { FileText, Image, Mail } from 'lucide-react';
import { JOB_TYPE_LABELS } from '../../lib/formatters.js';

const TYPE_ICONS = {
  SEND_EMAIL: Mail,
  GENERATE_REPORT: FileText,
  RESIZE_IMAGE: Image,
};

export function JobTypeBadge({ type }) {
  const Icon = TYPE_ICONS[type] || FileText;
  const label = JOB_TYPE_LABELS[type] || type;

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)] whitespace-nowrap">
      <Icon aria-hidden="true" className="h-3.5 w-3.5 text-[var(--text-subtle)]" />
      <span>{label}</span>
    </span>
  );
}
