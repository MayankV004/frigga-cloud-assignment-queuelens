import { ChevronDown } from 'lucide-react';

export function Select({
  ref,
  invalid = false,
  mono = false,
  className = '',
  wrapperClassName = '',
  children,
  ...props
}) {
  const border = invalid
    ? 'border-[var(--danger)] hover:border-[var(--danger)]'
    : 'border-[var(--border-strong)] hover:border-[var(--text-muted)]';

  return (
    <div className={`relative ${wrapperClassName}`}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={`w-full min-h-10 appearance-none rounded-[var(--radius-sm)] border bg-[var(--bg)] pl-3 pr-9 text-sm text-[var(--text)] transition-colors duration-[var(--dur-fast)] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${border} ${mono ? 'font-mono text-[13px]' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
      />
    </div>
  );
}
