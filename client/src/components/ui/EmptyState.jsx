export function EmptyState({ title, description, action = null, icon = null }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-subtle)]">
        {icon || (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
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
      <h2 className="text-sm font-semibold text-[var(--text)]">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
