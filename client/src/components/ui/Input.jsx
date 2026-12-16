const BASE_CONTROL =
  'w-full min-h-10 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] transition-colors duration-[var(--dur-fast)] disabled:opacity-55 disabled:cursor-not-allowed';

function borderTone(invalid, variant) {
  if (variant === 'underline') {
    return invalid
      ? 'border-0 border-b border-[var(--danger)] focus:border-[var(--danger)] rounded-none'
      : 'border-0 border-b border-[var(--border-strong)] hover:border-[var(--text-muted)] focus:border-[var(--accent)] rounded-none';
  }
  return invalid
    ? 'border border-[var(--danger)] hover:border-[var(--danger)]'
    : 'border border-[var(--border-strong)] hover:border-[var(--text-muted)]';
}

export function Input({
  ref,
  invalid = false,
  mono = false,
  pill = false,
  variant = 'default',
  className = '',
  ...props
}) {
  const shapeClass =
    variant === 'underline'
      ? ''
      : pill
        ? 'rounded-full px-4'
        : 'rounded-[var(--radius-sm)] px-3';
  const bgClass =
    variant === 'underline'
      ? 'bg-transparent'
      : /\bbg-/.test(className)
        ? ''
        : 'bg-[var(--bg)]';
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`${BASE_CONTROL} ${bgClass} ${shapeClass} ${borderTone(invalid, variant)} ${mono ? 'font-mono text-[13px]' : ''} ${className}`}
      {...props}
    />
  );
}

export function Textarea({
  ref,
  invalid = false,
  mono = false,
  className = '',
  ...props
}) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full rounded-[var(--radius-sm)] border bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] transition-colors duration-[var(--dur-fast)] disabled:opacity-55 disabled:cursor-not-allowed resize-y ${borderTone(invalid)} ${mono ? 'font-mono text-[13px]' : ''} ${className}`}
      {...props}
    />
  );
}
