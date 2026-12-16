import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const TONE_STYLES = {
  error:
    'border-[var(--status-dead-border)] bg-[var(--status-dead-bg)] text-[var(--status-dead-fg)]',
  info: 'border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--info-fg)]',
  success:
    'border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]',
};

const ICONS = {
  error: AlertCircle,
  info: Info,
  success: CheckCircle2,
};

export function InlineAlert({ tone = 'error', title, children, className = '' }) {
  const Icon = ICONS[tone] || AlertCircle;
  const role = tone === 'error' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={`flex items-start gap-2.5 rounded-[var(--radius-lg)] border p-3.5 text-sm ${TONE_STYLES[tone] || TONE_STYLES.error} ${className}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        <div className="break-words text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
