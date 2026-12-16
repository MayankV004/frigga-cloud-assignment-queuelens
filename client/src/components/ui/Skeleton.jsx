export function Skeleton({ variant = 'row', count = 3, className = '' }) {
  const items = Array.from({ length: count }, (_, idx) => idx);

  if (variant === 'card') {
    return (
      <div
        aria-hidden="true"
        className={`grid grid-cols-2 border-y border-[var(--border)] lg:grid-cols-4 lg:divide-x lg:divide-[var(--border)] ${className}`}
      >
        {items.map((idx) => (
          <div key={idx} className="space-y-3 px-4 py-4 first:pl-0">
            <div className="ql-skeleton h-3.5 w-20 rounded" />
            <div className="ql-skeleton h-7 w-14 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div aria-hidden="true" className={`bg-[var(--surface)] ${className}`}>
        <div className="h-9 border-b border-[var(--border)]" />
        <div className="divide-y divide-[var(--border)]">
          {items.map((idx) => (
            <div key={idx} className="flex h-11 items-center gap-4">
              <div className="ql-skeleton h-3.5 w-44 rounded" />
              <div className="ql-skeleton h-4 w-24 rounded" />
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
        className={`ql-skeleton h-32 rounded-[var(--radius-lg)] border border-[var(--border)] ${className}`}
      />
    );
  }

  return (
    <div aria-hidden="true" className={`space-y-2.5 ${className}`}>
      {items.map((idx) => (
        <div
          key={idx}
          className="ql-skeleton h-10 rounded-[var(--radius-sm)]"
        />
      ))}
    </div>
  );
}
