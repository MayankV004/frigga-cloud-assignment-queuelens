import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme.js';

const OPTIONS = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export function ThemeToggle({ compact = false, className = '' }) {
  const { mode, resolvedTheme, setMode } = useTheme();
  const activeIndex = Math.max(
    0,
    OPTIONS.findIndex((opt) => opt.value === mode)
  );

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
      className={`relative inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--bg)] p-[3px] ${className}`}
    >
      {compact && (
        <span
          aria-hidden="true"
          className="ql-toggle-thumb pointer-events-none absolute left-[3px] top-[3px] h-7 w-7 rounded-full bg-[var(--surface)] ring-1 ring-[var(--border)] shadow-[var(--shadow-sm)]"
          style={{ transform: `translateX(${activeIndex * 30}px)` }}
        />
      )}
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
            className={`ql-press relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors cursor-pointer ${
              compact ? 'h-7 w-7' : 'h-7 px-2.5 text-xs'
            } ${
              selected
                ? compact
                  ? 'text-[var(--accent)]'
                  : 'bg-[var(--surface)] text-[var(--accent)] ring-1 ring-[var(--border)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-subtle)] hover:text-[var(--text)]'
            }`}
          >
            <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {!compact && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
