import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const TONE_STYLES = {
  error: 'border-[#7f1d1d] bg-[#2a121a] text-[#fecdd3]',
  info: 'border-[#1e3a8a] bg-[#111c38] text-[#dbeafe]',
  success: 'border-[#065f46] bg-[#0d2820] text-[#d1fae5]',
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
      className={`flex items-start gap-2.5 rounded-[10px] border p-3 text-sm ${TONE_STYLES[tone] || TONE_STYLES.error} ${className}`}
    >
      <Icon aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="space-y-0.5 min-w-0">
        {title && <p className="font-medium">{title}</p>}
        <div className="break-words">{children}</div>
      </div>
    </div>
  );
}
