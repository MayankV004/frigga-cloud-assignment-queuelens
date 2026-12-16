import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { DLQPage } from './DLQPage.jsx';

describe('DLQPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('confirms manual retry via native dialog and posts to /api/jobs/:jobId/retry', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url, init) => {
        if (String(url).includes('/retry') && init?.method === 'POST') {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'content-type': 'application/json' }),
            json: async () => ({
              data: {
                job: {
                  id: 'dead-1',
                  name: 'Broken report',
                  status: 'queued',
                  retryGeneration: 1,
                },
              },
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
                  id: 'dead-1',
                  name: 'Broken report',
                  type: 'GENERATE_REPORT',
                  status: 'dead',
                  attemptsMade: 3,
                  maxAttempts: 3,
                  retryGeneration: 0,
                  lastError: 'Simulated failure on attempt 3.',
                  createdAt: '2026-12-16T00:00:00.000Z',
                },
              ],
            },
            meta: { page: 1, limit: 20, total: 1 },
          }),
        };
      });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter>
            <DLQPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    expect(await screen.findAllByText('Broken report')).toBeTruthy();

    await user.click(screen.getAllByRole('button', { name: 'Retry' })[0]);
    expect(await screen.findByText('Retry this dead job?')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Retry job' }));

    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(
          ([url, init]) =>
            String(url).includes('/api/jobs/dead-1/retry') &&
            init?.method === 'POST'
        )
      ).toBe(true);
    });
  });
});
