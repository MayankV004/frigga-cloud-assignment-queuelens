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
    `ql-press flex items-center rounded-[var(--radius-sm)] text-[13px] font-medium ${
      collapsed
        ? 'lg:justify-center lg:px-0 lg:py-2 gap-2.5 px-2.5 py-2'
        : 'gap-2.5 px-2.5 py-1.5'
    } ${
      isActive
        ? 'bg-[var(--surface-hover)] text-[var(--text)]'
        : 'text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)]'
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
        className={`ql-drawer fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border)] bg-[var(--bg)] lg:static lg:translate-x-0 ${
          collapsed ? 'w-60 lg:w-[60px]' : 'w-60 lg:w-56'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div
          className={`flex h-13 items-center ${
            collapsed
              ? 'justify-between px-3.5 lg:justify-center lg:px-2'
              : 'justify-between px-3.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-contrast)]">
              <Layers aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
            <span
              className={`truncate text-sm font-medium tracking-tight text-[var(--text)] ${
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

        <nav aria-label="Primary" className="flex-1 space-y-0.5 px-2.5 py-2">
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

        <div className="border-t border-[var(--border)] px-3 py-2.5 space-y-2">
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
            className={`flex items-center gap-2 text-xs text-[var(--text-subtle)] ${
              collapsed ? 'lg:justify-center' : ''
            }`}
          >
            <span
              aria-hidden="true"
              className="ql-status-pulse h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--status-completed-border)]"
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
