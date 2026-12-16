import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import {
  AlertOctagon,
  LayoutDashboard,
  Layers,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { IconButton } from '../ui/IconButton.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/jobs', label: 'Jobs', icon: ListChecks },
  { to: '/dead-letters', label: 'Dead Letter Queue', icon: AlertOctagon },
];

export function Sidebar({
  mobileOpen,
  onClose,
  collapsed,
  onToggleCollapse,
  returnFocusRef,
}) {
  const closeButtonRef = useRef(null);
  const wasMobileOpen = useRef(false);

  useEffect(() => {
    if (mobileOpen) {
      wasMobileOpen.current = true;
      closeButtonRef.current?.focus();
    } else if (wasMobileOpen.current) {
      wasMobileOpen.current = false;
      returnFocusRef?.current?.focus();
    }
  }, [mobileOpen, returnFocusRef]);

  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onClose]);

  const linkClass = ({ isActive }) =>
    `ql-press flex items-center rounded-[var(--radius-sm)] text-sm font-medium border ${
      collapsed ? 'lg:justify-center lg:px-0 lg:py-2.5 gap-3 px-3 py-2.5' : 'gap-2.5 px-3 py-2'
    } ${
      isActive
        ? 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text)] shadow-[var(--shadow-sm)]'
        : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
    }`;

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-[var(--backdrop)] lg:hidden"
        />
      )}
      <aside
        aria-label="Sidebar navigation"
        className={`ql-drawer fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border)] bg-[var(--surface)] lg:static lg:translate-x-0 ${
          collapsed ? 'w-64 lg:w-[68px]' : 'w-64 lg:w-60'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div
          className={`flex h-14 items-center border-b border-[var(--border)] ${
            collapsed ? 'justify-between px-4 lg:justify-center lg:px-2' : 'justify-between px-4'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--accent)]">
              <Layers aria-hidden="true" className="h-4 w-4" />
            </span>
            <span
              className={`truncate text-sm font-semibold tracking-tight text-[var(--text)] ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              QueueLens
            </span>
          </div>

          <IconButton
            ref={closeButtonRef}
            label="Close navigation menu"
            size="lg"
            onClick={onClose}
            className="lg:hidden"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </IconButton>

          <IconButton
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            size="sm"
            onClick={onToggleCollapse}
            className={`hidden lg:inline-flex ${collapsed ? 'lg:hidden' : ''}`}
          >
            <PanelLeftClose aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-1 p-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                className={linkClass}
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className={collapsed ? 'lg:sr-only' : ''}>
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-3 space-y-2.5">
          {collapsed && (
            <div className="hidden lg:flex justify-center">
              <IconButton
                label="Expand sidebar"
                aria-expanded={false}
                size="sm"
                onClick={onToggleCollapse}
              >
                <PanelLeftOpen aria-hidden="true" className="h-4 w-4" />
              </IconButton>
            </div>
          )}

          <div
            title="Simulated worker mode"
            className={`inline-flex w-full items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <span
              aria-hidden="true"
              className="ql-status-pulse h-2 w-2 shrink-0 rounded-full bg-[var(--status-completed-fg)]"
            />
            <span className={collapsed ? 'truncate lg:sr-only' : 'truncate'}>
              Simulated worker mode
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
