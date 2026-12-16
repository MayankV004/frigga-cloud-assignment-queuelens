export function EmptyState({ title, description, action = null }) {
  return (
    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <h2 className="text-base font-semibold text-[var(--text)]">{title}</h2>
      <p className="mt-1.5 text-sm text-[var(--text-muted)]">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
