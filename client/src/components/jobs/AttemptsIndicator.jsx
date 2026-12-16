export function AttemptsIndicator({
  attemptsMade,
  maxAttempts,
  generation = 0,
}) {
  const pct =
    maxAttempts > 0 ? Math.min(100, (attemptsMade / maxAttempts) * 100) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-[var(--text)]">
        <span>
          Attempt {attemptsMade} of {maxAttempts}
        </span>
        <span className="text-[var(--text-muted)]">Gen {generation}</span>
      </div>
      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)] border border-[var(--border)]"
      >
        <div
          className="h-full bg-[var(--primary)] transition-all duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
