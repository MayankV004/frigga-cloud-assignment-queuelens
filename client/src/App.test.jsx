import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App.jsx';

describe('App', () => {
  it('redirects unauthenticated visitors to Sign in', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
      }),
    });

    render(<App />);
    expect(await screen.findByText('Sign in to QueueLens')).toBeTruthy();

    vi.restoreAllMocks();
  });
});
