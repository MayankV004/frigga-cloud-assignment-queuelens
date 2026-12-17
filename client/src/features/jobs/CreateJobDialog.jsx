import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { Input, Textarea } from '../../components/ui/Input.jsx';
import { ModalDialog } from '../../components/ui/ModalDialog.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { useToast } from '../../hooks/useToast.js';
import { localDateTimeToUtcIso } from '../../lib/formatters.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { isValidEmail, parseStrictInteger } from '../../lib/validators.js';
import { createJob } from './jobsApi.js';

const FIELD_ID_MAP = {
  name: 'job-name',
  to: 'payload-to',
  subject: 'payload-subject',
  bodyPreview: 'payload-body-preview',
  reportName: 'payload-report-name',
  fileName: 'payload-file-name',
  width: 'payload-width',
  height: 'payload-height',
  maxAttempts: 'job-max-attempts',
  backoffMs: 'job-backoff',
  runAtLocal: 'job-run-at',
  durationMs: 'job-duration-ms',
  failUntilAttempt: 'job-fail-until',
};

const TYPE_PAYLOAD_ERROR_KEYS = [
  'to',
  'subject',
  'bodyPreview',
  'reportName',
  'fileName',
  'width',
  'height',
];

function formatApiErrorMessage(err) {
  const baseMessage = err?.message || 'Could not create job. Try again.';
  if (!Array.isArray(err?.details) || err.details.length === 0) {
    return baseMessage;
  }
  const detailText = err.details
    .map((item) => item?.message)
    .filter(Boolean)
    .join(' ');
  return detailText ? `${baseMessage} ${detailText}` : baseMessage;
}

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

function describeField(id, { error, hint } = {}) {
  const parts = [];
  if (error) parts.push(`${id}-error`);
  else if (hint) parts.push(`${id}-hint`);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

export function CreateJobDialog({ open, onClose, onCreated }) {
  const titleId = useId();
  const advancedPanelId = useId();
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
      setServerError(formatApiErrorMessage(err));
    },
  });

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === 'type') {
      setFieldErrors((prev) => {
        const next = { ...prev };
        for (const payloadKey of TYPE_PAYLOAD_ERROR_KEYS) {
          delete next[payloadKey];
        }
        return next;
      });
      return;
    }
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
      if (!isValidEmail(to)) errors.to = 'Enter a valid recipient email.';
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
      const width = parseStrictInteger(form.width, { min: 1, max: 4000 });
      const height = parseStrictInteger(form.height, { min: 1, max: 4000 });
      if (!fileName || fileName.length > 120) {
        errors.fileName = 'File name must be 1–120 characters.';
      }
      if (width === null) {
        errors.width = 'Width must be an integer 1–4000.';
      }
      if (height === null) {
        errors.height = 'Height must be an integer 1–4000.';
      }
      payload = { fileName, width, height };
    }

    const durationMs = parseStrictInteger(form.durationMs, {
      min: 0,
      max: 10000,
    });
    if (durationMs === null) {
      errors.durationMs = 'Duration must be an integer 0–10000 ms.';
    } else {
      payload.durationMs = durationMs;
    }

    const failUntilAttempt = parseStrictInteger(form.failUntilAttempt, {
      min: 0,
      max: 5,
    });
    if (failUntilAttempt === null) {
      errors.failUntilAttempt = 'Fail-until attempt must be an integer 0–5.';
    } else if (failUntilAttempt > 0) {
      payload.failUntilAttempt = failUntilAttempt;
    }

    const priority = parseStrictInteger(form.priority, { min: 1, max: 5 }) ?? 3;
    const maxAttempts = parseStrictInteger(form.maxAttempts, { min: 1, max: 5 });
    const backoffMs = parseStrictInteger(form.backoffMs, {
      min: 100,
      max: 60000,
    });

    if (maxAttempts === null) {
      errors.maxAttempts = 'Max attempts must be an integer 1–5.';
    }
    if (backoffMs === null) {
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
      return {
        errors,
        formError: 'Payload exceeds the 16 KiB limit.',
        body: null,
      };
    }

    if (Object.keys(errors).length > 0) {
      return { errors, formError: '', body: null };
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

    return { errors: null, formError: '', body };
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (mutation.isPending) {
      return;
    }
    setServerError('');

    const { errors, formError, body } = buildAndValidateRequest();
    if (errors || formError) {
      const nextErrors = errors || {};
      setFieldErrors(nextErrors);
      if (formError) {
        setServerError(formError);
      }
      const firstErrorKey = Object.keys(nextErrors).find(
        (key) => nextErrors[key] && FIELD_ID_MAP[key]
      );
      if (firstErrorKey) {
        if (
          (firstErrorKey === 'durationMs' ||
            firstErrorKey === 'failUntilAttempt') &&
          !showAdvanced
        ) {
          setShowAdvanced(true);
        }
        document.getElementById(FIELD_ID_MAP[firstErrorKey])?.focus();
      }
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
          <Input
            id="job-name"
            name="name"
            type="text"
            autoFocus
            required
            value={form.name}
            invalid={Boolean(fieldErrors.name)}
            aria-describedby={describeField('job-name', {
              error: fieldErrors.name,
            })}
            onChange={(e) => updateField('name', e.target.value)}
          />
        </FormField>

        <FormField label="Job type" htmlFor="job-type" required>
          <Select
            id="job-type"
            name="type"
            mono
            value={form.type}
            onChange={(e) => updateField('type', e.target.value)}
          >
            <option value="SEND_EMAIL">SEND_EMAIL</option>
            <option value="GENERATE_REPORT">GENERATE_REPORT</option>
            <option value="RESIZE_IMAGE">RESIZE_IMAGE</option>
          </Select>
        </FormField>

        {form.type === 'SEND_EMAIL' && (
          <Panel tone="raised" padding="sm" className="space-y-3">
            <FormField
              label="Recipient email"
              htmlFor="payload-to"
              error={fieldErrors.to}
              required
            >
              <Input
                id="payload-to"
                name="to"
                type="email"
                mono
                value={form.to}
                invalid={Boolean(fieldErrors.to)}
                aria-describedby={describeField('payload-to', {
                  error: fieldErrors.to,
                })}
                onChange={(e) => updateField('to', e.target.value)}
              />
            </FormField>

            <FormField
              label="Subject"
              htmlFor="payload-subject"
              error={fieldErrors.subject}
              required
            >
              <Input
                id="payload-subject"
                name="subject"
                type="text"
                value={form.subject}
                invalid={Boolean(fieldErrors.subject)}
                aria-describedby={describeField('payload-subject', {
                  error: fieldErrors.subject,
                })}
                onChange={(e) => updateField('subject', e.target.value)}
              />
            </FormField>

            <FormField
              label="Body preview"
              htmlFor="payload-body-preview"
              error={fieldErrors.bodyPreview}
              required
            >
              <Textarea
                id="payload-body-preview"
                name="bodyPreview"
                mono
                rows={3}
                value={form.bodyPreview}
                invalid={Boolean(fieldErrors.bodyPreview)}
                aria-describedby={describeField('payload-body-preview', {
                  error: fieldErrors.bodyPreview,
                })}
                onChange={(e) => updateField('bodyPreview', e.target.value)}
              />
            </FormField>
          </Panel>
        )}

        {form.type === 'GENERATE_REPORT' && (
          <Panel tone="raised" padding="sm">
            <FormField
              label="Report name"
              htmlFor="payload-report-name"
              error={fieldErrors.reportName}
              required
            >
              <Input
                id="payload-report-name"
                name="reportName"
                type="text"
                mono
                value={form.reportName}
                invalid={Boolean(fieldErrors.reportName)}
                aria-describedby={describeField('payload-report-name', {
                  error: fieldErrors.reportName,
                })}
                onChange={(e) => updateField('reportName', e.target.value)}
              />
            </FormField>
          </Panel>
        )}

        {form.type === 'RESIZE_IMAGE' && (
          <Panel tone="raised" padding="sm" className="space-y-3">
            <FormField
              label="File name"
              htmlFor="payload-file-name"
              error={fieldErrors.fileName}
              required
            >
              <Input
                id="payload-file-name"
                name="fileName"
                type="text"
                mono
                value={form.fileName}
                invalid={Boolean(fieldErrors.fileName)}
                aria-describedby={describeField('payload-file-name', {
                  error: fieldErrors.fileName,
                })}
                onChange={(e) => updateField('fileName', e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Width (px)"
                htmlFor="payload-width"
                error={fieldErrors.width}
                required
              >
                <Input
                  id="payload-width"
                  name="width"
                  type="number"
                  mono
                  min={1}
                  max={4000}
                  value={form.width}
                  invalid={Boolean(fieldErrors.width)}
                  aria-describedby={describeField('payload-width', {
                    error: fieldErrors.width,
                  })}
                  onChange={(e) => updateField('width', e.target.value)}
                />
              </FormField>

              <FormField
                label="Height (px)"
                htmlFor="payload-height"
                error={fieldErrors.height}
                required
              >
                <Input
                  id="payload-height"
                  name="height"
                  type="number"
                  mono
                  min={1}
                  max={4000}
                  value={form.height}
                  invalid={Boolean(fieldErrors.height)}
                  aria-describedby={describeField('payload-height', {
                    error: fieldErrors.height,
                  })}
                  onChange={(e) => updateField('height', e.target.value)}
                />
              </FormField>
            </div>
          </Panel>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Priority" htmlFor="job-priority">
            <Select
              id="job-priority"
              name="priority"
              value={form.priority}
              onChange={(e) => updateField('priority', e.target.value)}
            >
              <option value="5">5 · Critical</option>
              <option value="4">4 · High</option>
              <option value="3">3 · Normal</option>
              <option value="2">2 · Low</option>
              <option value="1">1 · Lowest</option>
            </Select>
          </FormField>

          <FormField
            label="Max attempts"
            htmlFor="job-max-attempts"
            error={fieldErrors.maxAttempts}
          >
            <Input
              id="job-max-attempts"
              name="maxAttempts"
              type="number"
              mono
              min={1}
              max={5}
              value={form.maxAttempts}
              invalid={Boolean(fieldErrors.maxAttempts)}
              aria-describedby={describeField('job-max-attempts', {
                error: fieldErrors.maxAttempts,
              })}
              onChange={(e) => updateField('maxAttempts', e.target.value)}
            />
          </FormField>

          <FormField
            label="Backoff (ms)"
            htmlFor="job-backoff"
            error={fieldErrors.backoffMs}
          >
            <Input
              id="job-backoff"
              name="backoffMs"
              type="number"
              mono
              min={100}
              max={60000}
              value={form.backoffMs}
              invalid={Boolean(fieldErrors.backoffMs)}
              aria-describedby={describeField('job-backoff', {
                error: fieldErrors.backoffMs,
              })}
              onChange={(e) => updateField('backoffMs', e.target.value)}
            />
          </FormField>
        </div>

        <FormField
          label="Run at (optional, local time)"
          htmlFor="job-run-at"
          hint="Leave blank to run immediately; converted to UTC ISO on submit."
          error={fieldErrors.runAtLocal}
        >
          <Input
            id="job-run-at"
            name="runAt"
            type="datetime-local"
            mono
            value={form.runAtLocal}
            invalid={Boolean(fieldErrors.runAtLocal)}
            aria-describedby={describeField('job-run-at', {
              error: fieldErrors.runAtLocal,
              hint: 'Leave blank to run immediately; converted to UTC ISO on submit.',
            })}
            onChange={(e) => updateField('runAtLocal', e.target.value)}
          />
        </FormField>

        <div className="border-t border-[var(--border)] pt-3">
          <button
            type="button"
            aria-expanded={showAdvanced}
            aria-controls={advancedPanelId}
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            {showAdvanced ? (
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>Advanced demo options</span>
          </button>

          {showAdvanced && (
            <div
              id={advancedPanelId}
              className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3.5"
            >
              <FormField
                label="Idempotency key"
                htmlFor="job-idempotency-key"
              >
                <Input
                  id="job-idempotency-key"
                  name="idempotencyKey"
                  type="text"
                  mono
                  maxLength={128}
                  value={form.idempotencyKey}
                  onChange={(e) => updateField('idempotencyKey', e.target.value)}
                />
              </FormField>

              <FormField
                label="Simulated duration (ms)"
                htmlFor="job-duration-ms"
                error={fieldErrors.durationMs}
              >
                <Input
                  id="job-duration-ms"
                  name="durationMs"
                  type="number"
                  mono
                  min={0}
                  max={10000}
                  value={form.durationMs}
                  invalid={Boolean(fieldErrors.durationMs)}
                  aria-describedby={describeField('job-duration-ms', {
                    error: fieldErrors.durationMs,
                  })}
                  onChange={(e) => updateField('durationMs', e.target.value)}
                />
              </FormField>

              <FormField
                label="Fail until attempt (demo)"
                htmlFor="job-fail-until"
                hint="Deterministic test failure (0–5)"
                error={fieldErrors.failUntilAttempt}
              >
                <Input
                  id="job-fail-until"
                  name="failUntilAttempt"
                  type="number"
                  mono
                  min={0}
                  max={5}
                  value={form.failUntilAttempt}
                  invalid={Boolean(fieldErrors.failUntilAttempt)}
                  aria-describedby={describeField('job-fail-until', {
                    error: fieldErrors.failUntilAttempt,
                    hint: 'Deterministic test failure (0–5)',
                  })}
                  onChange={(e) => updateField('failUntilAttempt', e.target.value)}
                />
              </FormField>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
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
