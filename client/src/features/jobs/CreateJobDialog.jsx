import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { ModalDialog } from '../../components/ui/ModalDialog.jsx';
import { useToast } from '../../hooks/useToast.js';
import { localDateTimeToUtcIso } from '../../lib/formatters.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { createJob } from './jobsApi.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_STATE = {
  name: '',
  type: 'SEND_EMAIL',
  to: '',
  subject: '',
  bodyPreview: '',
  reportName: '',
  fileName: '',
  width: '1280',
  height: '720',
  priority: '3',
  maxAttempts: '3',
  backoffMs: '2000',
  runAtLocal: '',
  idempotencyKey: '',
  durationMs: '300',
  failUntilAttempt: '0',
};

const INPUT_CLASS =
  'w-full min-h-10 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]';

export function CreateJobDialog({ open, onClose, onCreated }) {
  const titleId = useId();
  const qc = useQueryClient();
  const { showToast } = useToast();

  const [form, setForm] = useState(INITIAL_STATE);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const mutation = useMutation({
    mutationFn: createJob,
    onSuccess: async (job) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.jobs.all }),
        qc.invalidateQueries({ queryKey: queryKeys.dashboard.stats }),
      ]);
      showToast({ type: 'success', message: `Job "${job.name}" queued.` });
      setForm(INITIAL_STATE);
      setFieldErrors({});
      setServerError('');
      setShowAdvanced(false);
      onClose();
      onCreated?.(job);
    },
    onError: (err) => {
      setServerError(err?.message || 'Could not create job. Try again.');
    },
  });

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const buildAndValidateRequest = () => {
    const errors = {};
    const trimmedName = form.name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 120) {
      errors.name = 'Job name must be 3–120 characters.';
    }

    let payload = {};
    if (form.type === 'SEND_EMAIL') {
      const to = form.to.trim();
      const subject = form.subject.trim();
      const bodyPreview = form.bodyPreview.trim();
      if (!EMAIL_RE.test(to)) errors.to = 'Enter a valid recipient email.';
      if (!subject || subject.length > 120) {
        errors.subject = 'Subject must be 1–120 characters.';
      }
      if (!bodyPreview || bodyPreview.length > 500) {
        errors.bodyPreview = 'Body preview must be 1–500 characters.';
      }
      payload = { to, subject, bodyPreview };
    } else if (form.type === 'GENERATE_REPORT') {
      const reportName = form.reportName.trim();
      if (!reportName || reportName.length > 100) {
        errors.reportName = 'Report name must be 1–100 characters.';
      }
      payload = { reportName };
    } else if (form.type === 'RESIZE_IMAGE') {
      const fileName = form.fileName.trim();
      const width = Number(form.width);
      const height = Number(form.height);
      if (!fileName || fileName.length > 120) {
        errors.fileName = 'File name must be 1–120 characters.';
      }
      if (!Number.isInteger(width) || width < 1 || width > 4000) {
        errors.width = 'Width must be an integer 1–4000.';
      }
      if (!Number.isInteger(height) || height < 1 || height > 4000) {
        errors.height = 'Height must be an integer 1–4000.';
      }
      payload = { fileName, width, height };
    }

    const durationMs = Number(form.durationMs);
    if (!Number.isInteger(durationMs) || durationMs < 0 || durationMs > 10000) {
      errors.durationMs = 'Duration must be an integer 0–10000 ms.';
    } else {
      payload.durationMs = durationMs;
    }

    const failUntilAttempt = Number(form.failUntilAttempt);
    if (
      !Number.isInteger(failUntilAttempt) ||
      failUntilAttempt < 0 ||
      failUntilAttempt > 5
    ) {
      errors.failUntilAttempt = 'Fail-until attempt must be an integer 0–5.';
    } else if (failUntilAttempt > 0) {
      payload.failUntilAttempt = failUntilAttempt;
    }

    const priority = Number(form.priority);
    const maxAttempts = Number(form.maxAttempts);
    const backoffMs = Number(form.backoffMs);

    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
      errors.maxAttempts = 'Max attempts must be an integer 1–5.';
    }
    if (!Number.isInteger(backoffMs) || backoffMs < 100 || backoffMs > 60000) {
      errors.backoffMs = 'Base retry delay must be 100–60000 ms.';
    }

    let runAtIso = null;
    try {
      runAtIso = localDateTimeToUtcIso(form.runAtLocal);
    } catch (err) {
      errors.runAtLocal = err.message;
    }

    const serializedSize = new Blob([JSON.stringify(payload)]).size;
    if (serializedSize > 16384) {
      errors.name = 'Payload exceeds the 16 KiB limit.';
    }

    if (Object.keys(errors).length > 0) {
      return { errors, body: null };
    }

    const trimmedKey = form.idempotencyKey.trim();
    const body = {
      name: trimmedName,
      type: form.type,
      payload,
      priority,
      maxAttempts,
      backoffMs,
      ...(runAtIso ? { runAt: runAtIso } : {}),
      ...(trimmedKey ? { idempotencyKey: trimmedKey } : {}),
    };

    return { errors: null, body };
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setServerError('');

    const { errors, body } = buildAndValidateRequest();
    if (errors) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    mutation.mutate(body);
  };

  const handleClose = () => {
    if (mutation.isPending) {
      return;
    }
    setServerError('');
    setFieldErrors({});
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      titleId={titleId}
      title="Create a background job"
      busy={mutation.isPending}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <InlineAlert tone="info">
          This demo simulates work; it does not send real email or upload files.
        </InlineAlert>

        {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}

        <FormField
          label="Job name"
          htmlFor="job-name"
          error={fieldErrors.name}
          required
        >
          <input
            id="job-name"
            name="name"
            type="text"
            autoFocus
            required
            value={form.name}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(e) => updateField('name', e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField label="Job type" htmlFor="job-type" required>
          <select
            id="job-type"
            name="type"
            value={form.type}
            onChange={(e) => updateField('type', e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="SEND_EMAIL">SEND_EMAIL</option>
            <option value="GENERATE_REPORT">GENERATE_REPORT</option>
            <option value="RESIZE_IMAGE">RESIZE_IMAGE</option>
          </select>
        </FormField>

        {form.type === 'SEND_EMAIL' && (
          <div className="space-y-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface-raised)]/40 p-3.5">
            <FormField
              label="Recipient email"
              htmlFor="payload-to"
              error={fieldErrors.to}
              required
            >
              <input
                id="payload-to"
                name="to"
                type="email"
                value={form.to}
                aria-invalid={Boolean(fieldErrors.to)}
                onChange={(e) => updateField('to', e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField
              label="Subject"
              htmlFor="payload-subject"
              error={fieldErrors.subject}
              required
            >
              <input
                id="payload-subject"
                name="subject"
                type="text"
                value={form.subject}
                aria-invalid={Boolean(fieldErrors.subject)}
                onChange={(e) => updateField('subject', e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField
              label="Body preview"
              htmlFor="payload-body-preview"
              error={fieldErrors.bodyPreview}
              required
            >
              <textarea
                id="payload-body-preview"
                name="bodyPreview"
                rows={3}
                value={form.bodyPreview}
                aria-invalid={Boolean(fieldErrors.bodyPreview)}
                onChange={(e) => updateField('bodyPreview', e.target.value)}
                className="w-full rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-3 text-sm text-[var(--text)]"
              />
            </FormField>
          </div>
        )}

        {form.type === 'GENERATE_REPORT' && (
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-raised)]/40 p-3.5">
            <FormField
              label="Report name"
              htmlFor="payload-report-name"
              error={fieldErrors.reportName}
              required
            >
              <input
                id="payload-report-name"
                name="reportName"
                type="text"
                value={form.reportName}
                aria-invalid={Boolean(fieldErrors.reportName)}
                onChange={(e) => updateField('reportName', e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
        )}

        {form.type === 'RESIZE_IMAGE' && (
          <div className="space-y-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface-raised)]/40 p-3.5">
            <FormField
              label="File name"
              htmlFor="payload-file-name"
              error={fieldErrors.fileName}
              required
            >
              <input
                id="payload-file-name"
                name="fileName"
                type="text"
                value={form.fileName}
                aria-invalid={Boolean(fieldErrors.fileName)}
                onChange={(e) => updateField('fileName', e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Width (px)"
                htmlFor="payload-width"
                error={fieldErrors.width}
                required
              >
                <input
                  id="payload-width"
                  name="width"
                  type="number"
                  min={1}
                  max={4000}
                  value={form.width}
                  aria-invalid={Boolean(fieldErrors.width)}
                  onChange={(e) => updateField('width', e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                label="Height (px)"
                htmlFor="payload-height"
                error={fieldErrors.height}
                required
              >
                <input
                  id="payload-height"
                  name="height"
                  type="number"
                  min={1}
                  max={4000}
                  value={form.height}
                  aria-invalid={Boolean(fieldErrors.height)}
                  onChange={(e) => updateField('height', e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Priority" htmlFor="job-priority">
            <select
              id="job-priority"
              name="priority"
              value={form.priority}
              onChange={(e) => updateField('priority', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="5">5 · Critical</option>
              <option value="4">4 · High</option>
              <option value="3">3 · Normal</option>
              <option value="2">2 · Low</option>
              <option value="1">1 · Lowest</option>
            </select>
          </FormField>

          <FormField
            label="Max attempts"
            htmlFor="job-max-attempts"
            error={fieldErrors.maxAttempts}
          >
            <input
              id="job-max-attempts"
              name="maxAttempts"
              type="number"
              min={1}
              max={5}
              value={form.maxAttempts}
              aria-invalid={Boolean(fieldErrors.maxAttempts)}
              onChange={(e) => updateField('maxAttempts', e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField
            label="Backoff (ms)"
            htmlFor="job-backoff"
            error={fieldErrors.backoffMs}
          >
            <input
              id="job-backoff"
              name="backoffMs"
              type="number"
              min={100}
              max={60000}
              value={form.backoffMs}
              aria-invalid={Boolean(fieldErrors.backoffMs)}
              onChange={(e) => updateField('backoffMs', e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <FormField
          label="Run at (optional, local time)"
          htmlFor="job-run-at"
          hint="Leave blank to run immediately; converted to UTC ISO on submit."
          error={fieldErrors.runAtLocal}
        >
          <input
            id="job-run-at"
            name="runAt"
            type="datetime-local"
            value={form.runAtLocal}
            aria-invalid={Boolean(fieldErrors.runAtLocal)}
            onChange={(e) => updateField('runAtLocal', e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="border-t border-[var(--border)] pt-3">
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--focus)] hover:underline cursor-pointer"
          >
            {showAdvanced ? (
              <ChevronDown aria-hidden="true" className="h-4 w-4" />
            ) : (
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            )}
            <span>Advanced demo options</span>
          </button>

          {showAdvanced && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <FormField
                label="Idempotency key"
                htmlFor="job-idempotency-key"
              >
                <input
                  id="job-idempotency-key"
                  name="idempotencyKey"
                  type="text"
                  maxLength={128}
                  value={form.idempotencyKey}
                  onChange={(e) => updateField('idempotencyKey', e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                label="Simulated duration (ms)"
                htmlFor="job-duration-ms"
                error={fieldErrors.durationMs}
              >
                <input
                  id="job-duration-ms"
                  name="durationMs"
                  type="number"
                  min={0}
                  max={10000}
                  value={form.durationMs}
                  onChange={(e) => updateField('durationMs', e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                label="Fail until attempt (demo)"
                htmlFor="job-fail-until"
                hint="Deterministic test failure (0–5)"
                error={fieldErrors.failUntilAttempt}
              >
                <input
                  id="job-fail-until"
                  name="failUntilAttempt"
                  type="number"
                  min={0}
                  max={5}
                  value={form.failUntilAttempt}
                  onChange={(e) => updateField('failUntilAttempt', e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Create job
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
