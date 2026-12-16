import { NavLink } from 'react-router';
import {
  AlertOctagon,
  LayoutDashboard,
  Layers,
  ListChecks,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/jobs', label: 'Jobs', icon: ListChecks },
  { to: '/dead-letters', label: 'Dead Letter Queue', icon: AlertOctagon },
];

export function Sidebar({ mobileOpen, onClose }) {
  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
      isActive
        ? 'bg-[var(--surface-raised)] text-[var(--text)] border border-[var(--border)]'
        : 'text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)] border border-transparent'
    }`;

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}
      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
          <div className="flex items-center gap-2.5">
            <Layers
              aria-hidden="true"
              className="h-5 w-5 text-[var(--focus)]"
            />
            <span className="text-base font-semibold tracking-tight text-[var(--text)]">
              QueueLens
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] lg:hidden cursor-pointer"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={linkClass}
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
          Simulated worker mode
        </div>
      </aside>
    </>
  );
}
