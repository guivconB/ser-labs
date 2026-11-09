import { useRef } from 'react';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import './ConfirmDialog.css';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const cancelButtonRef = useRef(null);
  const confirmButtonRef = useRef(null);

  const initialFocusRef = variant === 'danger' ? cancelButtonRef : confirmButtonRef;

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onCancel}
      title={title}
      size="sm"
      closeOnBackdrop={!loading}
      initialFocusRef={initialFocusRef}
      footer={
        <div className="ui-confirm-dialog__actions">
          <Button ref={cancelButtonRef} variant="outline" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button ref={confirmButtonRef} variant={variant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="ui-confirm-dialog__body">
        {typeof message === 'string' ? (
          <p className="ui-confirm-dialog__message">{message}</p>
        ) : (
          message
        )}
      </div>
    </Modal>
  );
}
