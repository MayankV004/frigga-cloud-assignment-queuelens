import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../components/ui/ThemeProvider.jsx';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { AuthProvider } from '../auth/AuthProvider.jsx';
import { NotFoundPage } from '../not-found/NotFoundPage.jsx';
import LandingPage from './LandingPage.jsx';

function renderLanding() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter>
              <LandingPage />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('LandingPage & NotFoundPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows Sign in / Get started and omits simulation/tech-stack traces on landing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
      }),
    });

    renderLanding();

    expect(
      screen.getByRole('heading', {
        name: 'Background jobs you can actually see.',
      })
    ).toBeTruthy();
    expect(screen.queryByText('Simulation')).toBeNull();
    expect(screen.queryByText(/MongoDB/i)).toBeNull();
    expect(screen.getAllByRole('link', { name: /Get started/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Sign in/i }).length).toBeGreaterThan(0);
    expect(screen.getByText('Dead Letter Queue & manual retry')).toBeTruthy();
  });

  it('switches primary CTA to Open dashboard when user is authenticated', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        data: {
          user: { id: 'u-1', name: 'Demo Operator', email: 'demo@example.test' },
        },
      }),
    });

    renderLanding();

    expect(
      (await screen.findAllByRole('link', { name: /Open dashboard/i })).length
    ).toBeGreaterThan(0);
  });

  it('renders styled 404 NotFoundPage with home and dashboard links', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <NotFoundPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByText('404 · Not found')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Route not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Back to home/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open dashboard/i })).toBeTruthy();
  });
});
