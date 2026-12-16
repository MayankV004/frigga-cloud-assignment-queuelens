export function AttemptsIndicator({
  attemptsMade,
  maxAttempts,
  generation = 0,
}) {
  const pct =
    maxAttempts > 0 ? Math.min(100, (attemptsMade / maxAttempts) * 100) : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-[var(--text)]">
        <span className="font-mono tabular-nums">
          Attempt {attemptsMade} of {maxAttempts}
        </span>
        <span className="font-mono tabular-nums text-[var(--text-muted)]">
          Gen {generation}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg)]"
      >
        <div
          className="h-full bg-[var(--accent)] transition-[transform] duration-[var(--dur-fast)] ease-[var(--ease-out)] origin-left"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
}
