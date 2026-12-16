import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { JobsPage } from './JobsPage.jsx';

function renderJobsPage(initialEntry = '/jobs') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <JobsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('JobsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders jobs list, applies status filter, and supports empty filtered state reset', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url) => {
        const str = String(url);
        if (str.includes('status=dead')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'content-type': 'application/json' }),
            json: async () => ({
              data: { jobs: [] },
              meta: { page: 1, limit: 10, total: 0 },
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({
            data: {
              jobs: [
                {
                  id: 'job-1',
                  name: 'Welcome Email Batch',
                  type: 'SEND_EMAIL',
                  status: 'completed',
                  priority: 4,
                  attemptsMade: 1,
                  maxAttempts: 3,
                  retryGeneration: 0,
                  createdAt: '2026-12-16T09:00:00.000Z',
                },
              ],
            },
            meta: { page: 1, limit: 10, total: 1 },
          }),
        };
      });

    renderJobsPage();

    expect((await screen.findAllByText('Welcome Email Batch')).length).toBeGreaterThan(0);

    const statusGroup = screen.getByRole('group', { name: 'Status' });
    await user.click(within(statusGroup).getByRole('button', { name: 'Dead' }));
    expect(await screen.findByText('No matching jobs')).toBeTruthy();

    const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
    await user.click(clearButtons[0]);

    await waitFor(() => {
      expect(screen.getAllByText('Welcome Email Batch').length).toBeGreaterThan(0);
    });

    expect(
      fetchSpy.mock.calls.some(([url]) => String(url).includes('status=dead'))
    ).toBe(true);
  });

  it('renders error state with retry action when list fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'INTERNAL_ERROR', message: 'Database unavailable.' },
      }),
    });

    renderJobsPage();

    expect(await screen.findByText('Could not load jobs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});
