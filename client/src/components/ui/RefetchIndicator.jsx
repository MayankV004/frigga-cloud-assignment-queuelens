export function RefetchIndicator({ active, label = 'Refreshing' }) {
  if (!active) {
    return null;
  }

  return (
    <span
      role="status"
      aria-live="off"
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-subtle)]"
    >
      <span
        aria-hidden="true"
        className="ql-status-pulse h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
      />
      <span>{label}</span>
    </span>
  );
}
