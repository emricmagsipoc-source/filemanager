import React, { useEffect, useRef, useState } from 'react';
import Button from './Button';
import Modal from './Modal';

export function InputModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  label,
  initialValue = '',
  placeholder = '',
  submitLabel = 'Save',
  selectBaseName = false,
}) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setValue(initialValue);
    setError('');
    const timer = setTimeout(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      if (selectBaseName && initialValue.includes('.')) {
        const dotIndex = initialValue.lastIndexOf('.');
        input.setSelectionRange(0, dotIndex > 0 ? dotIndex : initialValue.length);
      } else {
        input.select();
      }
    }, 20);
    return () => clearTimeout(timer);
  }, [isOpen, initialValue, selectBaseName]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError('Please enter a name.');
      return;
    }
    if (/[/\\]/.test(trimmed)) {
      setError('Names cannot include "/" or "\\".');
      return;
    }
    onSubmit(trimmed);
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
          <Button variant="primary" type="submit" form="vd-input-modal-form">
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id="vd-input-modal-form" onSubmit={handleSubmit} className="vd-field">
        <label htmlFor="vd-input-modal-field" className="vd-field__label">
          {label}
        </label>
        <input
          id="vd-input-modal-field"
          ref={inputRef}
          type="text"
          className="vd-field__input"
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError('');
          }}
        />
        {error && <span className="vd-field__error">{error}</span>}
      </form>
    </Modal>
  );
}

export default InputModal;
