const VARIANT_CLASSES = {
  primary:
    'bg-[var(--accent)] text-[var(--accent-contrast)] border border-transparent hover:bg-[var(--accent-hover)] shadow-[var(--shadow-sm)]',
  secondary:
    'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--bg)] hover:border-[var(--border-strong)] shadow-[var(--shadow-sm)]',
  ghost:
    'bg-transparent text-[var(--text-muted)] border border-transparent hover:bg-[var(--surface-raised)] hover:text-[var(--text)]',
  danger:
    'bg-[var(--danger)] text-[var(--danger-contrast)] border border-transparent hover:bg-[var(--danger-hover)]',
};

const SIZE_CLASSES = {
  sm: 'min-h-8 px-2.5 text-xs font-medium',
  md: 'min-h-9 px-3 text-[13px] font-medium',
  lg: 'min-h-10 px-4 text-sm font-medium',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  pill = false,
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;
  const shapeClass = pill ? 'rounded-full' : 'rounded-[var(--radius-sm)]';

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`ql-press inline-flex items-center justify-center gap-1.5 ${shapeClass} disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
