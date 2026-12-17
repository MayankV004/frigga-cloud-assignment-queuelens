import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { JobDetailsPage } from './JobDetailsPage.jsx';

function renderDetails(jobId = 'job-42') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[`/jobs/${jobId}`]}>
          <Routes>
            <Route path="/jobs/:jobId" element={<JobDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('JobDetailsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders dead job details, tabs, timeline, and confirms empty-body manual retry', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url, init) => {
        const str = String(url);
        if (str.endsWith('/retry') && init?.method === 'POST') {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'content-type': 'application/json' }),
            json: async () => ({
              data: {
                job: {
                  id: 'job-42',
                  name: 'Exhausted Banner Resize',
                  status: 'queued',
                  retryGeneration: 1,
                },
              },
            }),
          };
        }
        if (str.includes('/events')) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'content-type': 'application/json' }),
            json: async () => ({
              data: {
                events: [
                  {
                    id: 'ev-1',
                    eventType: 'JOB_CREATED',
                    message: 'Job queued',
                    attempt: 0,
                    generation: 0,
                    createdAt: '2026-12-16T09:00:00.000Z',
                  },
                  {
                    id: 'ev-2',
                    eventType: 'JOB_MOVED_TO_DLQ',
                    message: 'Exhausted 3 attempts',
                    attempt: 3,
                    generation: 0,
                    createdAt: '2026-12-16T09:02:00.000Z',
                  },
                ],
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
              job: {
                id: 'job-42',
                name: 'Exhausted Banner Resize',
                type: 'RESIZE_IMAGE',
                status: 'dead',
                priority: 3,
                attemptsMade: 3,
                maxAttempts: 3,
                retryGeneration: 0,
                backoffMs: 2000,
                payload: {
                  fileName: 'hero.png',
                  width: 1920,
                  height: 1080,
                  failUntilAttempt: 5,
                },
                lastError: 'Simulated failure on attempt 3.',
                result: null,
                runAt: '2026-12-16T09:01:00.000Z',
                createdAt: '2026-12-16T09:00:00.000Z',
              },
            },
          }),
        };
      });

    renderDetails('job-42');

    expect(await screen.findByText('Exhausted Banner Resize')).toBeTruthy();
    expect(await screen.findByText('JOB_MOVED_TO_DLQ')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Payload' }));
    expect(screen.getByText(/hero\.png/)).toBeTruthy();

    // Keyboard ArrowRight / ArrowLeft tab navigation
    const payloadTab = screen.getByRole('tab', { name: 'Payload' });
    payloadTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Result / Error' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel')).toBeTruthy();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Payload' }).getAttribute('aria-selected')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'Retry job' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Retry this dead job?')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Retry job' }));

    await waitFor(() => {
      const retryCall = fetchSpy.mock.calls.find(
        ([url, init]) =>
          String(url).includes('/api/jobs/job-42/retry') &&
          init?.method === 'POST'
      );
      expect(retryCall).toBeTruthy();
      expect(retryCall[1].body).toBe('{}');
    });
  });

  it('shows ownership-safe 404 message when job is missing or inaccessible', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: { code: 'JOB_NOT_FOUND', message: 'Job not found.' },
      }),
    });

    renderDetails('foreign-job');

    expect(
      await screen.findByText(
        'This job does not exist or is not accessible by your account.'
      )
    ).toBeTruthy();
  });
});
