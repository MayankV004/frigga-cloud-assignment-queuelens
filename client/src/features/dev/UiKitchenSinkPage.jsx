import { useId, useState } from 'react';
import { Bell, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { AttemptsIndicator } from '../../components/jobs/AttemptsIndicator.jsx';
import { JobStatusBadge } from '../../components/jobs/JobStatusBadge.jsx';
import { JobTypeBadge } from '../../components/jobs/JobTypeBadge.jsx';
import { PriorityBadge } from '../../components/jobs/PriorityBadge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { IconButton } from '../../components/ui/IconButton.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { Input, Textarea } from '../../components/ui/Input.jsx';
import { ModalDialog } from '../../components/ui/ModalDialog.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import {
  TableBody,
  TableCell,
  TableContainer,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '../../components/ui/Table.jsx';
import { ThemeToggle } from '../../components/ui/ThemeToggle.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useTheme } from '../../hooks/useTheme.js';
import { useToast } from '../../hooks/useToast.js';
import { JOB_STATUS_MAP } from '../../lib/jobStatus.js';

export default function UiKitchenSinkPage() {
  useDocumentTitle('UI Kitchen Sink');
  const { mode, resolvedTheme } = useTheme();
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sampleType, setSampleType] = useState('SEND_EMAIL');
  const modalTitleId = useId();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)] px-6 py-3">
        <div className="mx-auto flex max-w-[var(--content-max-width)] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              DEV /__ui
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              mode: <code>{mode}</code> · resolved: <code>{resolvedTheme}</code>
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-[var(--content-max-width)] space-y-8 p-6 lg:px-8">
        <PageHeader
          title="QueueLens UI Primitives"
          description="Development kitchen sink inspecting semantic tokens, typography, status badges, and motion across themes."
          actions={
            <>
              <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
                Confirm dialog
              </Button>
              <Button onClick={() => setModalOpen(true)}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                <span>Open modal</span>
              </Button>
            </>
          }
        />

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Buttons & IconButtons
          </h2>
          <Panel className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" loading>
              Submitting
            </Button>
            <Button variant="secondary" disabled>
              Disabled
            </Button>
            <IconButton label="Refresh jobs" variant="secondary">
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
            </IconButton>
            <IconButton label="Delete draft" variant="ghost">
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </IconButton>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                showToast({
                  type: 'success',
                  message: 'Toast notification verified.',
                })
              }
            >
              <Bell aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Trigger toast</span>
            </Button>
          </Panel>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Status, Type & Priority Badges (Single Status Map)
          </h2>
          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {Object.keys(JOB_STATUS_MAP).map((status) => (
                <JobStatusBadge key={status} status={status} />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <JobTypeBadge type="SEND_EMAIL" />
              <JobTypeBadge type="GENERATE_REPORT" />
              <JobTypeBadge type="RESIZE_IMAGE" />
              {[1, 2, 3, 4, 5].map((p) => (
                <PriorityBadge key={p} priority={p} />
              ))}
            </div>
            <div className="max-w-sm">
              <AttemptsIndicator attemptsMade={2} maxAttempts={3} generation={1} />
            </div>
          </Panel>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Form Controls
          </h2>
          <Panel className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              label="Job name"
              htmlFor="ks-name"
              hint="3 to 120 characters."
              required
            >
              <Input id="ks-name" placeholder="e.g. Weekly metrics digest" />
            </FormField>
            <FormField
              label="Job type"
              htmlFor="ks-type"
              error="Demo validation state preview."
              required
            >
              <Select
                id="ks-type"
                mono
                invalid
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value)}
              >
                <option value="SEND_EMAIL">SEND_EMAIL</option>
                <option value="GENERATE_REPORT">GENERATE_REPORT</option>
                <option value="RESIZE_IMAGE">RESIZE_IMAGE</option>
              </Select>
            </FormField>
            <FormField
              label="Payload preview (mono)"
              htmlFor="ks-payload"
              className="md:col-span-2"
            >
              <Textarea
                id="ks-payload"
                mono
                rows={3}
                defaultValue={'{\n  "reportName": "Q4 Ops Summary"\n}'}
              />
            </FormField>
          </Panel>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Table Primitive
          </h2>
          <TableContainer caption="Kitchen sink jobs sample">
            <TableHeader>
              <tr>
                <TableHeaderCell>Job</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Attempts</TableHeaderCell>
              </tr>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Nightly Invoice Export</TableCell>
                <TableCell>
                  <JobTypeBadge type="GENERATE_REPORT" />
                </TableCell>
                <TableCell>
                  <JobStatusBadge status="active" />
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums">1/3</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Welcome Onboarding Mail</TableCell>
                <TableCell>
                  <JobTypeBadge type="SEND_EMAIL" />
                </TableCell>
                <TableCell>
                  <JobStatusBadge status="completed" />
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums">1/3</TableCell>
              </TableRow>
            </TableBody>
          </TableContainer>
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Alerts & ErrorState
            </h2>
            <InlineAlert tone="info" title="Simulated worker active">
              Handlers simulate work deterministically without external delivery.
            </InlineAlert>
            <InlineAlert tone="success" title="Job requeued">
              Generation 1 scheduled for worker claim.
            </InlineAlert>
            <ErrorState
              title="Sample error banner"
              message="Could not load jobs. Try again."
              onRetry={() => showToast({ type: 'info', message: 'Retry clicked' })}
            />
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Skeleton & EmptyState
            </h2>
            <Skeleton variant="table" count={2} />
            <EmptyState
              title="No dead jobs"
              description="Jobs that exhaust automatic retries appear here for manual inspection."
              action={<Button variant="secondary">View all jobs</Button>}
            />
          </div>
        </section>
      </main>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        titleId={modalTitleId}
        title="Sample native dialog"
      >
        <p className="text-sm text-[var(--text-muted)]">
          Top-layer dialog animated via @starting-style and allow-discrete with native Escape support.
        </p>
        <div className="mt-5 flex justify-end">
          <Button onClick={() => setModalOpen(false)}>Done</Button>
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm action?"
        description="Checks focus management and Escape-to-close on ConfirmDialog."
        onConfirm={() => setConfirmOpen(false)}
      />
    </div>
  );
}
