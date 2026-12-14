import React, { useEffect, useState } from 'react';
import fileLogo from '../assets/filelogo.png';
import { useAuth } from '../hooks/useAuth';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import './Auth.css';

export function Register({ onSwitchToLogin, isModal = false, onClose }) {
  const { register, enterDemoMode, authError, setAuthError } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match. Re-enter the same password in both fields.');
      return;
    }
    setSubmitting(true);
    setAuthError('');
    try {
      await register(name.trim(), email.trim(), password);
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!isModal || !onClose) return undefined;
    const handleEsc = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isModal, onClose]);

  const cardContent = (
    <div className={`vd-auth-card ${isModal ? 'vd-auth-card--modal' : ''}`}>
      {isModal && onClose && (
        <button
          type="button"
          className="vd-auth-modal__close"
          onClick={onClose}
          aria-label="Close sign up modal"
          title="Close"
        >
          <Icon name="x" size={16} />
        </button>
      )}
      <div className="vd-auth-brand">
        <img src={fileLogo} alt="DocuCore logo" />
        <div>
          <h1 className="vd-auth-title">Create account</h1>
          <p className="vd-auth-sub">Start storing files securely with DocuCore</p>
        </div>
      </div>

      {authError && <div className="vd-auth-error">{authError}</div>}

      <form className="vd-auth-form" onSubmit={handleSubmit}>
        <div className="vd-field">
          <label htmlFor="register-name" className="vd-field__label">Full name</label>
          <input
            id="register-name"
            type="text"
            className="vd-field__input"
            placeholder="Emyric Rosales"
            value={name}
            onChange={(e) => { setAuthError(''); setName(e.target.value); }}
            minLength={2}
            required
          />
        </div>

        <div className="vd-field">
          <label htmlFor="register-email" className="vd-field__label">Email address</label>
          <input
            id="register-email"
            type="email"
            className="vd-field__input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => { setAuthError(''); setEmail(e.target.value); }}
            required
          />
        </div>

        <div className="vd-field">
          <label htmlFor="register-password" className="vd-field__label">Password</label>
          <div className="vd-password-wrap">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              className="vd-field__input vd-password-input"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => { setAuthError(''); setPassword(e.target.value); }}
              minLength={6}
              required
            />
            <button
              type="button"
              className="vd-password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              <Icon name={showPassword ? 'eye-off' : 'eye'} size={16} />
            </button>
          </div>
        </div>

        <div className="vd-field">
          <label htmlFor="register-confirm-password" className="vd-field__label">Confirm password</label>
          <input
            id="register-confirm-password"
            type={showPassword ? 'text' : 'password'}
            className="vd-field__input"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => { setAuthError(''); setConfirmPassword(e.target.value); }}
            minLength={6}
            required
          />
        </div>

        <Button type="submit" variant="primary" size="lg" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create Account'}
        </Button>
      </form>

      <Button variant="ghost" size="sm" onClick={() => enterDemoMode('user').catch(() => {})}>
        Continue in Local User Mode
      </Button>

      <p className="vd-auth-footer">
        Already have an account?{' '}
        <button
          type="button"
          className="vd-auth-link"
          onClick={() => { setAuthError(''); onSwitchToLogin(); }}
        >
          Sign in
        </button>
      </p>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="vd-auth-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Create account"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && onClose) onClose();
        }}
      >
        {cardContent}
      </div>
    );
  }

  return <div className="vd-auth-shell">{cardContent}</div>;
}

export default Register;
