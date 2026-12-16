import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';

export function RetryConfirmationDialog({
  open,
  onClose,
  onConfirm,
  loading = false,
  jobName,
}) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      loading={loading}
      title="Retry this dead job?"
      description={`Retrying "${jobName}" starts a new retry generation, resets attempts to 0, clears any demo failUntilAttempt flag, and keeps prior execution events intact.`}
      confirmLabel="Retry job"
    />
  );
}
