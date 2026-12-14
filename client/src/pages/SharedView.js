import React from 'react';
import fileLogo from '../assets/filelogo.png';
import Icon from '../components/common/Icon';
import './Auth.css';

export function SharedView() {
  return (
    <div className="vd-auth-shell">
      <div className="vd-auth-card" style={{ maxWidth: 540 }}>
        <div className="vd-auth-brand">
          <img src={fileLogo} alt="DocuCore logo" />
          <div>
            <h1 className="vd-auth-title">Shared Item</h1>
            <p className="vd-auth-sub">DocuCore Local Workspace</p>
          </div>
        </div>

        <div className="vd-help-card">
          <div className="vd-help-card__title">
            <Icon name="info" size={18} />
            <span>Public share links are unavailable in Local Mode</span>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            This workspace stores everything in your browser. Sign in to open the vault and use the
            in-app sharing and download tools.
          </p>
        </div>

        <div className="vd-auth-footer">
          <a href="/" className="vd-auth-link">
            Open DocuCore Workspace
          </a>
        </div>
      </div>
    </div>
  );
}

export default SharedView;
