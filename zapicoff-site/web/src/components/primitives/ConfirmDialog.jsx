import React, { useEffect, useRef } from 'react';

import { Button } from './Button';

export const ConfirmDialog = ({
  open,
  title,
  children,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  variant = 'danger',
  busy = false,
  onConfirm,
  onClose
}) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handler = (event) => {
      event.preventDefault();
      if (!busy) onClose?.();
    };
    dialog.addEventListener('cancel', handler);
    return () => dialog.removeEventListener('cancel', handler);
  }, [onClose, busy]);

  const handleBackdrop = (event) => {
    if (event.target === ref.current && !busy) {
      onClose?.();
    }
  };

  return (
    <dialog
      ref={ref}
      className="modal"
      onClick={handleBackdrop}
      aria-labelledby={title ? 'confirm-dialog-title' : undefined}
    >
      <div className="modal__card">
        {title ? <h2 id="confirm-dialog-title" className="modal__title">{title}</h2> : null}
        {children ? <div className="modal__body">{children}</div> : null}
        <div className="modal__actions">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={onConfirm} disabled={busy}>
            {busy ? 'Подождите…' : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
};
