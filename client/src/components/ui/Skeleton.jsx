export function Skeleton({ variant = 'row', count = 3 }) {
  const items = Array.from({ length: count }, (_, idx) => idx);

  if (variant === 'card') {
    return (
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {items.map((idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4"
          />
        ))}
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="space-y-2.5">
      {items.map((idx) => (
        <div
          key={idx}
          className="h-12 animate-pulse rounded-[10px] border border-[var(--border)] bg-[var(--surface)]"
        />
      ))}
    </div>
  );
}
