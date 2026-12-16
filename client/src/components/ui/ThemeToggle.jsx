import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme.js';

const OPTIONS = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export function ThemeToggle({ compact = false, className = '' }) {
  const { mode, resolvedTheme, setMode } = useTheme();

  const handleKeyDown = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + step + OPTIONS.length) % OPTIONS.length;
    const nextOption = OPTIONS[nextIndex];
    setMode(nextOption.value);
    const parent = event.currentTarget.parentElement;
    const buttons = parent?.querySelectorAll('[role="radio"]');
    buttons?.[nextIndex]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={`Color theme (current: ${mode}, resolved: ${resolvedTheme})`}
      className={`inline-flex items-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] p-0.5 ${className}`}
    >
      {OPTIONS.map((opt, idx) => {
        const Icon = opt.Icon;
        const selected = mode === opt.value;
        const statusHint =
          opt.value === 'system' ? `System (${resolvedTheme})` : opt.label;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={statusHint}
            title={statusHint}
            tabIndex={selected ? 0 : -1}
            onClick={() => setMode(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`ql-press inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] font-medium cursor-pointer ${
              compact
                ? 'h-9 min-w-9 px-2 text-xs'
                : 'min-h-9 px-2.5 text-xs'
            } ${
              selected
                ? 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] shadow-[var(--shadow-sm)]'
                : 'border border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className={compact ? 'sr-only sm:not-sr-only' : ''}>
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
