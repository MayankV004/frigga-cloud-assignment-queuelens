import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { DashboardPage } from './DashboardPage.jsx';

function renderDashboard() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('DashboardPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty state and displays em-dash-free placeholder when successRate is null', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/dashboard/stats')) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({
            data: {
              totalJobs: 1,
              queued: 1,
              active: 0,
              completed: 0,
              dead: 0,
              successRate: null,
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          data: { jobs: [] },
          meta: { page: 1, limit: 5, total: 0 },
        }),
      };
    });

    renderDashboard();

    expect(await screen.findByText('No finished jobs yet')).toBeTruthy();
    expect(screen.getByText('Waiting for completed or dead runs')).toBeTruthy();
    expect(screen.queryByText('—')).toBeNull();
    expect(
      await screen.findByText(
        'No jobs yet — create a job to see its lifecycle.'
      )
    ).toBeTruthy();
  });

  it('renders error state with retry button when stats fail', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'INTERNAL_ERROR', message: 'Failed' },
      }),
    });

    renderDashboard();
    expect(
      await screen.findByText('Could not load queue statistics')
    ).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Retry' }).length).toBeGreaterThan(
      0
    );
  });
});
