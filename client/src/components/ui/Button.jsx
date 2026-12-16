const VARIANT_CLASSES = {
  primary:
    'bg-[var(--accent)] text-[var(--accent-contrast)] border border-transparent hover:bg-[var(--accent-hover)]',
  secondary:
    'bg-[var(--surface-raised)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]',
  ghost:
    'bg-transparent text-[var(--text-muted)] border border-transparent hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
  danger:
    'bg-[var(--danger)] text-[var(--danger-contrast)] border border-transparent hover:bg-[var(--danger-hover)]',
};

const SIZE_CLASSES = {
  sm: 'min-h-9 px-3 text-xs font-medium',
  md: 'min-h-10 px-3.5 text-sm font-medium',
  lg: 'min-h-11 px-4.5 text-sm font-medium',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`ql-press inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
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
