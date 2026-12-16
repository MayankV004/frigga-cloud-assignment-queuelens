import { MemoryRouter } from 'react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobStatusBadge } from '../jobs/JobStatusBadge.jsx';
import { Sidebar } from '../layout/Sidebar.jsx';
import { Topbar } from '../layout/Topbar.jsx';
import { AnimatedNumber } from './AnimatedNumber.jsx';
import { RelativeTime } from './RelativeTime.jsx';
import { ThemeProvider } from './ThemeProvider.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

describe('UI-1 Foundation primitives', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, val) => store.set(key, String(val)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset.theme;
    delete document.documentElement.dataset.themeMode;
    document.documentElement.style.colorScheme = '';
  });

  it('switches 3-state ThemeToggle between system, light, and dark with DOM updates', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    const group = screen.getByRole('radiogroup');
    expect(group.getAttribute('aria-label')).toContain('current: system');

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem('ql-theme')).toBe('dark');

    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(window.localStorage.getItem('ql-theme')).toBe('light');

    await user.click(screen.getByRole('radio', { name: /System/i }));
    expect(window.localStorage.getItem('ql-theme')).toBeNull();
    expect(document.documentElement.dataset.themeMode).toBe('system');
  });

  it('opens Topbar user disclosure, closes on outside click and Escape, and triggers Sign out', async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();

    render(
      <ThemeProvider>
        <div>
          <Topbar
            title="Jobs"
            user={{ name: 'Ada Lovelace', email: 'ada@example.test' }}
            onSignOut={onSignOut}
            signingOut={false}
            onMenuClick={vi.fn()}
          />
          <button type="button">Outside target</button>
        </div>
      </ThemeProvider>
    );

    const trigger = screen.getByRole('button', { name: /Account menu/i });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    await user.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('ada@example.test')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Outside target' })
    );
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('renders live and reserved statuses from the single status map', () => {
    render(
      <div>
        <JobStatusBadge status="cancelled" />
        <JobStatusBadge status="paused" />
      </div>
    );

    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(screen.getByText('Paused')).toBeTruthy();
  });

  it('renders Sidebar worker status pill and triggers collapse toggle', async () => {
    const user = userEvent.setup();
    const onToggleCollapse = vi.fn();

    render(
      <MemoryRouter>
        <Sidebar
          mobileOpen={false}
          onClose={vi.fn()}
          collapsed={false}
          onToggleCollapse={onToggleCollapse}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Simulated worker mode')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);
  });

  it('renders RelativeTime with absolute title and AnimatedNumber without extra changes on equal values', () => {
    const { rerender } = render(
      <div>
        <RelativeTime value="2026-12-16T09:00:00.000Z" />
        <AnimatedNumber value={7} />
      </div>
    );

    const timeEl = document.querySelector('time');
    expect(timeEl?.getAttribute('dateTime')).toBe('2026-12-16T09:00:00.000Z');
    expect(timeEl?.getAttribute('title')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();

    rerender(
      <div>
        <RelativeTime value="2026-12-16T09:00:00.000Z" />
        <AnimatedNumber value={7} />
      </div>
    );
    expect(screen.getByText('7')).toBeTruthy();
  });
});
