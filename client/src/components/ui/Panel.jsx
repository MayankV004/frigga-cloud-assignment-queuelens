const TONE_CLASSES = {
  default: 'border-[var(--border)] bg-[var(--surface)]',
  raised: 'border-[var(--border)] bg-[var(--surface-raised)]',
  danger: 'border-[var(--status-dead-border)] bg-[var(--status-dead-bg)]',
};

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Panel({
  as = 'div',
  tone = 'default',
  padding = 'md',
  className = '',
  children,
  ...props
}) {
  const Tag = as;
  return (
    <Tag
      className={`rounded-[var(--radius-lg)] border ${TONE_CLASSES[tone] || TONE_CLASSES.default} ${PADDING_CLASSES[padding] || PADDING_CLASSES.md} ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
