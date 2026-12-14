import React, { useEffect, useState } from 'react';
import fileLogo from '../assets/filelogo.png';
import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD } from '../context/AuthContext';
import { useAuth } from '../hooks/useAuth';
import { ADMIN_ROUTE_PATH } from '../utils/constants';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import './Auth.css';

export function Login({ forceAdminPortal = false, isModal = false, onClose, onSwitchToRegister }) {
  const {
    user,
    isAuthenticated,
    isAdmin,
    isAdminRoute,
    navigateToPortal,
    login,
    loginAdmin,
    confirmPasswordReset,
    enterDemoMode,
    authError,
    setAuthError,
  } = useAuth();

  const isAdminMode = Boolean(forceAdminPortal || isAdminRoute);

  const [email, setEmail] = useState(() => (isAdminMode ? DEFAULT_ADMIN_EMAIL : ''));
  const [password, setPassword] = useState(() => (isAdminMode ? DEFAULT_ADMIN_PASSWORD : ''));
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState('credentials');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetMaskedEmail, setResetMaskedEmail] = useState('');

  useEffect(() => {
    if (isAdminMode) {
      setEmail((prev) => prev || DEFAULT_ADMIN_EMAIL);
      setPassword((prev) => prev || DEFAULT_ADMIN_PASSWORD);
    } else {
      setEmail('');
      setPassword('');
    }
    setStep('credentials');
    setResetIdentifier('');
    setResetPassword('');
    setResetConfirmPassword('');
    setResetMaskedEmail('');
  }, [isAdminMode]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setAuthError('');
    try {
      if (isAdminMode) {
        await loginAdmin(email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (event) => {
    event.preventDefault();
    if (resetPassword !== resetConfirmPassword) {
      setAuthError('Passwords do not match. Re-enter the same password in both fields.');
      return;
    }
    setSubmitting(true);
    setAuthError('');
    try {
      const result = await confirmPasswordReset({
        identifier: resetIdentifier.trim(),
        newPassword: resetPassword,
      });
      if (resetIdentifier.includes('@')) {
        setEmail(resetIdentifier.trim());
      }
      setResetMaskedEmail(result?.maskedEmail || '');
      setResetPassword('');
      setResetConfirmPassword('');
      setStep('reset-success');
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  const backToLogin = () => {
    setStep('credentials');
    setResetIdentifier('');
    setResetPassword('');
    setResetConfirmPassword('');
    setResetMaskedEmail('');
    setAuthError('');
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
          aria-label="Close sign in modal"
          title="Close"
        >
          <Icon name="x" size={16} />
        </button>
      )}
      <div className="vd-auth-brand">
        <img src={fileLogo} alt="DocuCore logo" />
        <div>
          <h1 className="vd-auth-title">
            {isAdminMode
              ? 'Admin Sign In'
              : step === 'reset-identify'
              ? 'Reset password'
              : step === 'reset-success'
              ? 'Password updated'
              : 'Welcome back'}
          </h1>
          <p className="vd-auth-sub">
            {isAdminMode
              ? 'DocuCore Self-Admin Control Portal'
              : step === 'reset-identify'
              ? 'Enter your email or DocuCore ID and choose a new password'
              : step === 'reset-success'
              ? 'Sign in with your new password'
              : 'Sign in to your DocuCore vault'}
          </p>
        </div>
      </div>

      {isAdminMode && (
        <div className="vd-auth-notice">
          <strong>Admin Route:</strong> <code className="mono">{ADMIN_ROUTE_PATH}</code>
          {'  '}
          <strong>Account:</strong> <code className="mono">{DEFAULT_ADMIN_EMAIL}</code>
        </div>
      )}

      {isAdminMode && isAuthenticated && !isAdmin && (
        <div className="vd-auth-error">
          Signed in as <strong>{user?.email}</strong> (User). Only Administrator accounts can access{' '}
          <code className="mono">{ADMIN_ROUTE_PATH}</code>.
        </div>
      )}

      {authError && <div className="vd-auth-error">{authError}</div>}

      {step === 'reset-identify' ? (
        <>
          <form className="vd-auth-form" onSubmit={handleConfirmReset}>
            <div className="vd-field">
              <label htmlFor="reset-identifier" className="vd-field__label">Email or DocuCore ID</label>
              <input
                id="reset-identifier"
                type="text"
                className="vd-field__input"
                placeholder="you@example.com or DOC-00002"
                value={resetIdentifier}
                onChange={(e) => { setAuthError(''); setResetIdentifier(e.target.value); }}
                autoComplete="username"
                required
              />
            </div>

            <div className="vd-field">
              <label htmlFor="reset-password" className="vd-field__label">New password</label>
              <div className="vd-password-wrap">
                <input
                  id="reset-password"
                  type={showResetPassword ? 'text' : 'password'}
                  className="vd-field__input vd-password-input"
                  placeholder="At least 6 characters"
                  value={resetPassword}
                  onChange={(e) => { setAuthError(''); setResetPassword(e.target.value); }}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="vd-password-toggle"
                  onClick={() => setShowResetPassword((prev) => !prev)}
                  aria-label={showResetPassword ? 'Hide new password' : 'Show new password'}
                  title={showResetPassword ? 'Hide new password' : 'Show new password'}
                >
                  <Icon name={showResetPassword ? 'eye-off' : 'eye'} size={16} />
                </button>
              </div>
            </div>

            <div className="vd-field">
              <label htmlFor="reset-confirm-password" className="vd-field__label">Confirm new password</label>
              <input
                id="reset-confirm-password"
                type={showResetPassword ? 'text' : 'password'}
                className="vd-field__input"
                placeholder="Re-enter your new password"
                value={resetConfirmPassword}
                onChange={(e) => { setAuthError(''); setResetConfirmPassword(e.target.value); }}
                minLength={6}
                required
              />
            </div>

            <Button type="submit" variant="primary" size="lg" disabled={submitting}>
              {submitting ? 'Resetting password…' : 'Reset Password'}
            </Button>
          </form>

          <p className="vd-auth-footer">
            <button type="button" className="vd-auth-link" onClick={backToLogin}>
              Back to sign in
            </button>
          </p>
        </>
      ) : step === 'reset-success' ? (
        <>
          <div className="vd-auth-notice">
            Your DocuCore password has been updated. Sign in with your new password.
            {resetMaskedEmail ? ` (${resetMaskedEmail})` : ''}
          </div>
          <Button variant="primary" size="lg" onClick={backToLogin}>
            Back to Sign In
          </Button>
        </>
      ) : (
        <>
          <form className="vd-auth-form" onSubmit={handleSubmit}>
            <div className="vd-field">
              <label htmlFor="login-email" className="vd-field__label">Email address</label>
              <input
                id="login-email"
                type="email"
                className="vd-field__input"
                placeholder={isAdminMode ? DEFAULT_ADMIN_EMAIL : 'you@example.com'}
                value={email}
                onChange={(e) => { setAuthError(''); setEmail(e.target.value); }}
                required
              />
            </div>

            <div className="vd-field">
              <label htmlFor="login-password" className="vd-field__label">Password</label>
              <div className="vd-password-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="vd-field__input vd-password-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setAuthError(''); setPassword(e.target.value); }}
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

            <Button type="submit" variant="primary" size="lg" disabled={submitting}>
              {submitting ? (isAdminMode ? 'Signing in…' : 'Signing in…') : (isAdminMode ? 'Sign In as Admin' : 'Sign In')}
            </Button>
          </form>

          {!isAdminMode && (
            <p className="vd-auth-footer">
              <button
                type="button"
                className="vd-auth-link"
                onClick={() => { setAuthError(''); setResetIdentifier(email.trim()); setStep('reset-identify'); }}
              >
                Forgot password?
              </button>
            </p>
          )}

          <Button variant="ghost" size="sm" onClick={() => enterDemoMode(isAdminMode ? 'admin' : 'user').catch(() => {})}>
            Continue in Local {isAdminMode ? 'Admin' : 'User'} Mode
          </Button>

          {!isAdminMode && onSwitchToRegister && (
            <p className="vd-auth-footer">
              New to DocuCore?{' '}
              <button type="button" className="vd-auth-link" onClick={() => { setAuthError(''); onSwitchToRegister(); }}>
                Create account
              </button>
            </p>
          )}
        </>
      )}

      {isAdminMode && (
        <p className="vd-auth-footer">
          <button type="button" className="vd-auth-link" onClick={() => { setAuthError(''); navigateToPortal('user'); }}>
            &larr; Back to User Portal (/)
          </button>
        </p>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div
        className="vd-auth-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label={isAdminMode ? 'Admin Sign In' : 'Sign In'}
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

export default Login;
