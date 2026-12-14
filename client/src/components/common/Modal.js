import React, { useEffect } from 'react';
import Icon from './Icon';
import './Modal.css';

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  headerExtra,
  panelClassName = '',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="vd-modal-backdrop"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`vd-modal vd-modal--${size} ${panelClassName}`.trim()}>
        <div className="vd-modal__header">
          <h2 className="vd-modal__title truncate">{title}</h2>
          <div className="flex items-center gap-2">
            {headerExtra}
            <button
              type="button"
              className="vd-modal__close"
              onClick={onClose}
              aria-label="Close modal"
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>
        <div className="vd-modal__body">{children}</div>
        {footer && <div className="vd-modal__footer">{footer}</div>}
      </div>
    </div>
  );
}

export default Modal;
