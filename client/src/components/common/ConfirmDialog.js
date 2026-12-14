import React from 'react';
import Button from './Button';
import Icon from './Icon';
import Modal from './Modal';

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
}) {
  const handleConfirm = () => {
    onConfirm();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={variant} onClick={handleConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3 items-center">
        <div
          style={{
            flexShrink: 0,
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor:
              variant === 'danger' ? 'var(--color-danger-soft)' : 'var(--color-warning-soft)',
            color: variant === 'danger' ? 'var(--color-danger)' : 'var(--color-warning)',
          }}
        >
          <Icon name="alert" size={20} />
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.55 }}>
          {message}
        </p>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
