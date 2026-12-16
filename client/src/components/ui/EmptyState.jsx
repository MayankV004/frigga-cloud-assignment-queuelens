export function EmptyState({ title, description, action = null, icon = null }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] bg-[var(--bg)]/50 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--surface)] text-[var(--text-subtle)] shadow-[var(--shadow-sm)] border border-[var(--border)]">
        {icon || (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-4.5 w-4.5"
          >
            <rect
              x="4"
              y="5"
              width="16"
              height="4"
              rx="1.5"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <rect
              x="4"
              y="11"
              width="12"
              height="4"
              rx="1.5"
              stroke="currentColor"
              strokeWidth="1.5"
              opacity="0.7"
            />
            <rect
              x="4"
              y="17"
              width="8"
              height="2.5"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.5"
              opacity="0.45"
            />
          </svg>
        )}
      </div>
      <h2 className="text-sm font-medium text-[var(--text)]">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
