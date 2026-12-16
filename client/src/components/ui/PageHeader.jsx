export function PageHeader({ title, description, actions = null }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-[22px] font-medium tracking-tight text-[var(--text)]">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
