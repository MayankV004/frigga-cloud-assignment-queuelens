import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton.jsx';

/**
 * Native <dialog> modal wrapper using showModal()/close() for top-layer focus
 * containment, automatic focus restoration, and Escape-to-close.
 */
export function ModalDialog({
  open,
  onClose,
  titleId,
  title,
  busy = false,
  maxWidthClass = 'max-w-xl',
  children,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleCancel = (event) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      className={`ql-dialog m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto ${maxWidthClass} rounded-[var(--radius-xl)] p-0`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-3.5">
        <h2
          id={titleId}
          className="text-base font-semibold tracking-tight text-[var(--text)]"
        >
          {title}
        </h2>
        <IconButton
          label="Close dialog"
          size="lg"
          onClick={() => !busy && onClose()}
          disabled={busy}
        >
          <X aria-hidden="true" className="h-4.5 w-4.5" />
        </IconButton>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
