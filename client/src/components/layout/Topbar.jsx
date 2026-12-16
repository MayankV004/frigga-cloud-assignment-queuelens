import { LogOut, Menu } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export function Topbar({ title, user, onSignOut, signingOut, onMenuClick }) {
  return (
    <header className="flex h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)] lg:hidden cursor-pointer"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
        <span className="truncate text-sm font-medium text-[var(--text-muted)]">
          {title}
        </span>
      </div>

      {user && (
        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium text-[var(--text)] leading-tight">
              {user.name}
            </p>
            <p className="text-xs text-[var(--text-muted)] leading-tight">
              {user.email}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={onSignOut}
            loading={signingOut}
            aria-label="Sign out"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            <span>Sign out</span>
          </Button>
        </div>
      )}
    </header>
  );
}
