import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { localDateTimeToUtcIso } from '../../lib/formatters.js';
import { CreateJobDialog } from './CreateJobDialog.jsx';

describe('CreateJobDialog', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses native <dialog> showModal, supports Escape-to-close, converts runAt to UTC ISO, and submits', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCreated = vi.fn();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        data: {
          job: { id: 'job-123', name: 'Weekly Report', status: 'queued' },
        },
      }),
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <CreateJobDialog open onClose={onClose} onCreated={onCreated} />
        </ToastProvider>
      </QueryClientProvider>
    );

    const dialog = document.querySelector('dialog');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(
      screen.getByText(
        'This demo simulates work; it does not send real email or upload files.'
      )
    ).toBeTruthy();

    // Escape / cancel event triggers onClose when idle
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Switch type to GENERATE_REPORT and trigger client validation error
    await user.selectOptions(screen.getByLabelText(/Job type/i), 'GENERATE_REPORT');
    await user.click(screen.getByRole('button', { name: 'Create job' }));
    expect(screen.getByText('Job name must be 3–120 characters.')).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Fill valid fields including datetime-local
    await user.type(screen.getByLabelText(/Job name/i), 'Weekly Report');
    await user.type(screen.getByLabelText(/Report name/i), 'Ops Summary');
    const localInput = '2026-12-20T14:30';
    fireEvent.change(screen.getByLabelText(/Run at/i), {
      target: { value: localInput },
    });

    await user.click(screen.getByRole('button', { name: 'Create job' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    const [, init] = fetchSpy.mock.calls[0];
    const sentBody = JSON.parse(init.body);
    expect(sentBody.name).toBe('Weekly Report');
    expect(sentBody.type).toBe('GENERATE_REPORT');
    expect(sentBody.payload.reportName).toBe('Ops Summary');
    expect(sentBody.runAt).toBe(localDateTimeToUtcIso(localInput));
    expect(onCreated).toHaveBeenCalledWith({
      id: 'job-123',
      name: 'Weekly Report',
      status: 'queued',
    });
  });
});
