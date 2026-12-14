import React from 'react';
import fileLogo from '../../assets/filelogo.png';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import './LoadingOverlay.css';

export function Spinner({ size = 'md', className = '' }) {
  return (
    <span className={`vd-spinner vd-spinner--${size} ${className}`.trim()} aria-hidden="true">
      <span className="vd-spinner__orbit">
        <span className="vd-spinner__dot" />
        <span className="vd-spinner__dot" />
        <span className="vd-spinner__dot" />
        <span className="vd-spinner__dot" />
      </span>
    </span>
  );
}

export function UserSplashScreen({ label = 'Preparing your workspace…' }) {
  return (
    <div className="vd-splash" role="status" aria-live="polite" aria-label={label}>
      <div className="vd-splash__inner">
        <div className="vd-splash__logo-ring">
          <img src={fileLogo} alt="DocuCore logo" className="vd-splash__logo" />
        </div>
        <h1 className="vd-splash__title">DocuCore</h1>
        <p className="vd-splash__sub">File Manager &amp; Cloud Vault</p>
        <Spinner size="md" />
        <div className="vd-splash__bar" aria-hidden="true">
          <div className="vd-splash__bar-fill" />
        </div>
        <span className="vd-splash__status">{label}</span>
      </div>
    </div>
  );
}

export function AuthTransitionOverlay({ label = 'Signing in…' }) {
  return (
    <div
      className="vd-loading-overlay"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="vd-loading-card">
        <Spinner size="lg" />
        <span className="vd-loading-card__label">{label}</span>
      </div>
    </div>
  );
}

export function LoadingOverlay() {
  const { authTransition } = useAuth();
  const { isLoading, isUploading, loadingState } = useFiles();

  const active = Boolean(
    authTransition?.active || isLoading || isUploading || loadingState?.active
  );
  if (!active) return null;

  const label = authTransition?.active
    ? authTransition.label || 'Signing in…'
    : isUploading
    ? 'Uploading files…'
    : loadingState?.label || 'Loading workspace…';

  return (
    <div
      className="vd-loading-overlay"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="vd-loading-card">
        <Spinner size="lg" />
        <span className="vd-loading-card__label">{label}</span>
      </div>
    </div>
  );
}

export default LoadingOverlay;
