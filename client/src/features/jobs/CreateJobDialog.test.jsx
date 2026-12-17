import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/ToastProvider.jsx';
import { localDateTimeToUtcIso } from '../../lib/formatters.js';
import { CreateJobDialog } from './CreateJobDialog.jsx';

function renderDialog(props = {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <CreateJobDialog open onClose={vi.fn()} {...props} />
      </ToastProvider>
    </QueryClientProvider>
  );
}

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

    renderDialog({ onClose, onCreated });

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
    expect(document.activeElement).toBe(screen.getByLabelText(/Job name/i));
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

  it('rejects empty numeric advanced fields, clears stale type errors on type switch, and submits RESIZE_IMAGE', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        data: {
          job: { id: 'job-img', name: 'Resize Hero', status: 'queued' },
        },
      }),
    });

    renderDialog();

    await user.type(screen.getByLabelText(/Job name/i), 'Resize Hero');
    // Trigger SEND_EMAIL field error first
    await user.click(screen.getByRole('button', { name: 'Create job' }));
    expect(screen.getByText('Enter a valid recipient email.')).toBeTruthy();

    // Switching back to SEND_EMAIL after switching away should have cleared stale error
    await user.selectOptions(screen.getByLabelText(/Job type/i), 'RESIZE_IMAGE');
    await user.selectOptions(screen.getByLabelText(/Job type/i), 'SEND_EMAIL');
    expect(screen.queryByText('Enter a valid recipient email.')).toBeNull();

    // Switch to RESIZE_IMAGE and test advanced blank numeric rejection
    await user.selectOptions(screen.getByLabelText(/Job type/i), 'RESIZE_IMAGE');
    await user.type(screen.getByLabelText(/File name/i), 'hero.png');

    const advancedBtn = screen.getByRole('button', {
      name: /Advanced demo options/i,
    });
    expect(advancedBtn.getAttribute('aria-expanded')).toBe('false');
    await user.click(advancedBtn);
    expect(advancedBtn.getAttribute('aria-expanded')).toBe('true');

    const durationInput = screen.getByLabelText(/Simulated duration/i);
    await user.clear(durationInput);
    await user.click(screen.getByRole('button', { name: 'Create job' }));

    expect(
      screen.getByText('Duration must be an integer 0–10000 ms.')
    ).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.type(durationInput, '150');
    await user.click(screen.getByRole('button', { name: 'Create job' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    const sentBody = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(sentBody.type).toBe('RESIZE_IMAGE');
    expect(sentBody.payload).toEqual({
      fileName: 'hero.png',
      width: 1280,
      height: 720,
      durationMs: 150,
    });
  });

  it('prevents duplicate submissions and locks Escape close while request is pending, and renders API error details', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    let rejectFetch;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectFetch = reject;
        })
    );

    renderDialog({ onClose });

    await user.selectOptions(screen.getByLabelText(/Job type/i), 'GENERATE_REPORT');
    await user.type(screen.getByLabelText(/Job name/i), 'Pending Test Job');
    await user.type(screen.getByLabelText(/Report name/i), 'Monthly');

    const submitBtn = screen.getByRole('button', { name: 'Create job' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(submitBtn.disabled).toBe(true);
    });

    // Duplicate submit event and Escape cancel while pending must be ignored
    const form = document.querySelector('form');
    fireEvent.submit(form);
    fireEvent(document.querySelector('dialog'), new Event('cancel', { cancelable: true }));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    // Now simulate 400 validation error with details from server
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 400,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
          details: [{ path: 'payload.reportName', message: 'Invalid report name.' }],
        },
      }),
    });

    rejectFetch(new TypeError('network'));
    await waitFor(() => {
      expect(submitBtn.disabled).toBe(false);
    });

    await user.click(submitBtn);
    expect(
      await screen.findByText(/Request validation failed\. Invalid report name\./)
    ).toBeTruthy();
  });
});
