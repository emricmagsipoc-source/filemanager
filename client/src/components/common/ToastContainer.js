import React from 'react';
import { useFiles } from '../../hooks/useFiles';
import Icon from './Icon';
import './Toast.css';

const ICON_MAP = {
  success: 'check',
  error: 'alert',
  warning: 'alert',
  info: 'info',
};

export function ToastContainer() {
  const { toasts, removeToast } = useFiles();

  if (toasts.length === 0) return null;

  return (
    <div className="vd-toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`vd-toast vd-toast--${toast.type || 'info'}`}>
          <Icon
            name={ICON_MAP[toast.type] || 'info'}
            size={16}
            className="vd-toast__icon"
          />
          <span className="vd-toast__message">{toast.message}</span>
          <button
            type="button"
            className="vd-toast__close"
            onClick={() => removeToast(toast.id)}
            aria-label="Dismiss notification"
          >
            <Icon name="x" size={14} />
          </button>
          {toast.duration > 0 && (
            <span
              className="vd-toast__progress"
              style={{ animationDuration: `${toast.duration}ms` }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export default ToastContainer;
