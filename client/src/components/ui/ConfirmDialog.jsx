import { useId } from 'react';
import { Button } from './Button.jsx';
import { ModalDialog } from './ModalDialog.jsx';

export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel = 'Confirm',
  onConfirm,
  loading = false,
}) {
  const titleId = useId();

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title={title}
      busy={loading}
      maxWidthClass="max-w-md"
    >
      <p className="text-sm leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-2.5">
        <Button
          variant="secondary"
          onClick={onClose}
          disabled={loading}
          autoFocus
        >
          Cancel
        </Button>
        <Button variant="primary" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </ModalDialog>
  );
}
