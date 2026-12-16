export function Skeleton({ variant = 'row', count = 3, className = '' }) {
  const items = Array.from({ length: count }, (_, idx) => idx);

  if (variant === 'card') {
    return (
      <div
        aria-hidden="true"
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 ${className}`}
      >
        {items.map((idx) => (
          <div
            key={idx}
            className="ql-skeleton h-24 rounded-[var(--radius-lg)] border border-[var(--border)]"
          />
        ))}
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div
        aria-hidden="true"
        className={`overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] ${className}`}
      >
        <div className="h-10 border-b border-[var(--border)] bg-[var(--surface-raised)]" />
        <div className="divide-y divide-[var(--border)]">
          {items.map((idx) => (
            <div key={idx} className="flex h-11 items-center gap-4 px-4">
              <div className="ql-skeleton h-3.5 w-44 rounded" />
              <div className="ql-skeleton h-5 w-24 rounded-[var(--radius-sm)]" />
              <div className="ql-skeleton h-5 w-20 rounded-full" />
              <div className="ql-skeleton ml-auto h-3.5 w-16 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'panel') {
    return (
      <div
        aria-hidden="true"
        className={`ql-skeleton h-40 rounded-[var(--radius-lg)] border border-[var(--border)] ${className}`}
      />
    );
  }

  return (
    <div aria-hidden="true" className={`space-y-2.5 ${className}`}>
      {items.map((idx) => (
        <div
          key={idx}
          className="ql-skeleton h-11 rounded-[var(--radius-lg)] border border-[var(--border)]"
        />
      ))}
    </div>
  );
}
