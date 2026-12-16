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
    : 'border-[var(--border)] hover:border-[var(--border-strong)]';

  return (
    <div className={`relative ${wrapperClassName}`}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={`w-full min-h-9 appearance-none rounded-[var(--radius-sm)] border bg-[var(--surface)] pl-2.5 pr-8 text-[13px] text-[var(--text)] shadow-[var(--shadow-sm)] transition-colors duration-[var(--dur-fast)] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${border} ${mono ? 'font-mono text-xs' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]"
      />
    </div>
  );
}
