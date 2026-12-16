import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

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
      className={`m-auto w-[calc(100%-1.5rem)] ${maxWidthClass} rounded-[14px] p-0 shadow-2xl`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
        <h1 id={titleId} className="text-lg font-semibold text-[var(--text)]">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => !busy && onClose()}
          disabled={busy}
          aria-label="Close dialog"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)] disabled:opacity-50 cursor-pointer"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
