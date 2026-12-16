import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app/App.jsx';

describe('App', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders public landing at / and redirects unauthenticated /dashboard visitors to Sign in', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
      }),
    });

    window.history.pushState({}, '', '/');
    const first = render(<App />);
    expect(
      await screen.findByRole('heading', {
        name: 'Background jobs you can actually see.',
      })
    ).toBeTruthy();
    first.unmount();

    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    expect(await screen.findByText('Sign in to QueueLens')).toBeTruthy();
  });
});
