import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, User } from 'lucide-react';
import { IconButton } from '../ui/IconButton.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';

export function Topbar({
  title,
  user,
  onSignOut,
  signingOut,
  onMenuClick,
  menuButtonRef,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          ref={menuButtonRef}
          label="Open navigation menu"
          size="lg"
          onClick={onMenuClick}
          className="lg:hidden"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </IconButton>
        <span className="truncate text-[13px] font-medium text-[var(--text-muted)]">
          {title}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle compact />

        {user && (
          <div ref={menuContainerRef} className="relative">
            <button
              ref={triggerRef}
              type="button"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-controls={menuId}
              aria-label={`Account menu (${user.name})`}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="ql-press inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-raised)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              <User
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[var(--text-muted)]"
              />
              <span className="hidden max-w-[120px] truncate sm:inline">
                {user.name}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3 w-3 text-[var(--text-subtle)] transition-transform duration-[var(--dur-fast)] ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div
                id={menuId}
                role="menu"
                aria-label="Account actions"
                className="absolute right-0 mt-1.5 w-56 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-lg)]"
              >
                <div className="border-b border-[var(--border)] px-2.5 py-2">
                  <p className="truncate text-xs font-medium text-[var(--text)]">
                    {user.name}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[var(--text-subtle)]">
                    {user.email}
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={signingOut}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="ql-press flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-raised)] disabled:opacity-50 cursor-pointer"
                  >
                    <LogOut
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-[var(--text-muted)]"
                    />
                    <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
