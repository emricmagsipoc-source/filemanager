import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { PAGE_TITLES, PAGES } from '../../utils/constants';
import { formatBytes, formatRelativeTime } from '../../utils/formatters';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import SearchBar from '../common/SearchBar';

function getInitials(name, email) {
  const source = String(name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const ADMIN_REQUEST_TYPES = [
  'Revoke Shared Access',
  'Storage Quota Increase',
  'Account Support',
];

export function Header({ onOpenSidebar }) {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();
  const {
    currentPage,
    setCurrentPage,
    theme,
    toggleTheme,
    uploadFiles,
    isUploading,
    storageUsed,
    storageQuota,
    incomingJoinRequests,
    joinedVaults,
    respondToJoinRequest,
    requestVaultJoinByDocId,
    adminRequests,
    submitAdminRequest,
  } = useFiles();

  const fileInputRef = useRef(null);
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [requestsTab, setRequestsTab] = useState('incoming');

  const [reqType, setReqType] = useState(ADMIN_REQUEST_TYPES[0]);
  const [reqTargetEmail, setReqTargetEmail] = useState('');
  const [reqMessage, setReqMessage] = useState('');
  const [sendingReq, setSendingReq] = useState(false);
  const [joinOwnerId, setJoinOwnerId] = useState('');
  const [sendingJoin, setSendingJoin] = useState(false);

  const pendingIncoming = useMemo(
    () => incomingJoinRequests.filter((r) => r.status === 'pending'),
    [incomingJoinRequests]
  );
  const acceptedIncoming = useMemo(
    () => incomingJoinRequests.filter((r) => r.status === 'approved'),
    [incomingJoinRequests]
  );
  const revokedIncoming = useMemo(
    () => incomingJoinRequests.filter((r) => r.status === 'rejected'),
    [incomingJoinRequests]
  );

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const handleQuickUpload = async (event) => {
    const { files } = event.target;
    if (files && files.length > 0) {
      await uploadFiles(files);
      setCurrentPage(PAGES.FILES);
      event.target.value = '';
    }
  };

  const handleOpenSettings = () => {
    setMenuOpen(false);
    setProfileOpen(false);
    setRequestsOpen(false);
    setCurrentPage(PAGES.SETTINGS);
  };

  const handleOpenRequests = (tab = 'incoming') => {
    setMenuOpen(false);
    setProfileOpen(false);
    setRequestsTab(tab);
    setRequestsOpen(true);
  };

  const handleOpenLoginModal = () => {
    setMenuOpen(false);
    setProfileOpen(false);
    setRequestsOpen(false);
    openAuthModal('login');
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    setProfileOpen(false);
    setRequestsOpen(false);
    await logout();
  };

  const handleSendAdminRequest = async (event) => {
    event.preventDefault();
    if (!reqMessage.trim()) return;
    setSendingReq(true);
    try {
      await submitAdminRequest({
        requestType: reqType,
        targetEmail: reqTargetEmail,
        message: reqMessage,
      });
      setReqTargetEmail('');
      setReqMessage('');
    } finally {
      setSendingReq(false);
    }
  };

  const handleSendJoinRequest = async (event) => {
    event.preventDefault();
    if (!joinOwnerId.trim() || sendingJoin) return;
    setSendingJoin(true);
    try {
      const join = await requestVaultJoinByDocId(joinOwnerId);
      if (join) setJoinOwnerId('');
    } finally {
      setSendingJoin(false);
    }
  };

  const displayName = user?.name || 'Sign In';
  const displayEmail = user?.isDemo ? 'Local Workspace' : user?.email || 'Not signed in';
  const displayDocId = user?.docId || 'Assigning…';
  const initials = getInitials(user?.name, user?.email);

  return (
    <>
      <header className="vd-header">
        <div className="vd-header__left">
          <button
            type="button"
            className="vd-header__menu-btn"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
          >
            <Icon name="menu" size={18} />
          </button>
          <h1 className="vd-header__title truncate">
            {PAGE_TITLES[currentPage] || 'DocuCore'}
          </h1>
        </div>

        <div className="vd-header__center">
          <SearchBar />
        </div>

        <div className="vd-header__actions">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="sr-only"
            onChange={handleQuickUpload}
            aria-label="Quick upload files"
          />
          <Button
            variant="primary"
            size="md"
            icon="upload"
            className="vd-header__upload-btn"
            disabled={!isAuthenticated || isUploading}
            onClick={() => {
              if (!isAuthenticated) {
                openAuthModal('login');
                return;
              }
              fileInputRef.current?.click();
            }}
            aria-label="Upload files"
          >
            <span className="vd-header__upload-label">
              {isUploading ? 'Uploading…' : 'Upload'}
            </span>
          </Button>

          <button
            type="button"
            className="vd-icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
          </button>

          {user ? (
            <div className="vd-account-menu" ref={menuRef}>
              <button
                type="button"
                className={`vd-account-trigger ${menuOpen ? 'vd-account-trigger--open' : ''}`}
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title="Account, Profile, Requests & Login"
              >
                <span className="vd-account-avatar" aria-hidden="true">
                  {initials}
                </span>
                <span className="vd-account-trigger__label">{displayName}</span>
                {pendingIncoming.length > 0 && (
                  <span className="vd-account-badge" aria-label={`${pendingIncoming.length} pending requests`}>
                    {pendingIncoming.length}
                  </span>
                )}
                <Icon name="chevron-down" size={14} />
              </button>

              {menuOpen && (
                <div className="vd-account-dropdown" role="menu" aria-label="Account options">
                  <div className="vd-account-dropdown__head">
                    <span className="vd-account-avatar vd-account-avatar--lg" aria-hidden="true">
                      {initials}
                    </span>
                    <div className="vd-account-dropdown__meta">
                      <span className="vd-account-dropdown__name truncate">{displayName}</span>
                      <span className="vd-account-dropdown__email truncate">{displayEmail}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        ID: {displayDocId}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item"
                    onClick={() => {
                      setMenuOpen(false);
                      setProfileOpen(true);
                    }}
                  >
                    <Icon name="user" size={16} />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item"
                    onClick={() => handleOpenRequests('incoming')}
                  >
                    <Icon name="shield" size={16} />
                    <span>Requests &amp; Access</span>
                    {(pendingIncoming.length > 0 || incomingJoinRequests.length > 0) && (
                      <span className="vd-account-dropdown__badge">
                        {pendingIncoming.length > 0 ? pendingIncoming.length : incomingJoinRequests.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item"
                    onClick={() => handleOpenRequests('joined')}
                  >
                    <Icon name="move" size={16} />
                    <span>Join a Vault</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item"
                    onClick={() => handleOpenRequests('admin')}
                  >
                    <Icon name="info" size={16} />
                    <span>Request to Admin</span>
                    {adminRequests.length > 0 && (
                      <span className="vd-account-dropdown__badge">{adminRequests.length}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item"
                    onClick={handleOpenSettings}
                  >
                    <Icon name="settings" size={16} />
                    <span>Settings</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item"
                    onClick={() => {
                      setMenuOpen(false);
                      setCurrentPage(PAGES.FILES);
                    }}
                  >
                    <Icon name="folder" size={16} />
                    <span>My Files</span>
                  </button>

                  <div className="vd-account-dropdown__divider" />

                  <button
                    type="button"
                    role="menuitem"
                    className="vd-account-dropdown__item vd-account-dropdown__item--danger"
                    onClick={handleSignOut}
                  >
                    <Icon name="log-out" size={16} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Button
              variant="secondary"
              size="md"
              icon="log-in"
              onClick={handleOpenLoginModal}
              aria-label="Sign in"
            >
              Sign In
            </Button>
          )}
        </div>
      </header>

      <Modal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Account Profile"
        footer={
          <>
            <Button variant="secondary" onClick={handleOpenSettings}>
              Open Settings
            </Button>
            <Button variant="danger" onClick={handleSignOut}>
              Sign out
            </Button>
          </>
        }
      >
        <div className="vd-profile-card">
          <div className="vd-profile-card__top">
            <span className="vd-account-avatar vd-account-avatar--lg" aria-hidden="true">
              {initials}
            </span>
            <div className="vd-account-dropdown__meta">
              <strong className="vd-account-dropdown__name">{displayName}</strong>
              <span className="vd-account-dropdown__email">{user?.email || 'Local Workspace'}</span>
            </div>
          </div>

          <div className="vd-profile-card__rows">
            <div className="vd-profile-card__stat">
              <span className="vd-profile-card__stat-label">DocuCore ID</span>
              <span className="vd-profile-card__stat-value mono">{displayDocId}</span>
            </div>
            <div className="vd-profile-card__stat">
              <span className="vd-profile-card__stat-label">Workspace Mode</span>
              <span className="vd-profile-card__stat-value">
                Local Vault
              </span>
            </div>
            <div className="vd-profile-card__stat">
              <span className="vd-profile-card__stat-label">Storage Used</span>
              <span className="vd-profile-card__stat-value">
                {formatBytes(storageUsed)} / {formatBytes(storageQuota)}
              </span>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={requestsOpen}
        onClose={() => setRequestsOpen(false)}
        title="Requests, Access & Admin"
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setRequestsOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="vd-requests-tabs" role="tablist" aria-label="Requests and access sections">
          <button
            type="button"
            role="tab"
            aria-selected={requestsTab === 'incoming'}
            className={`vd-requests-tab ${requestsTab === 'incoming' ? 'vd-requests-tab--active' : ''}`}
            onClick={() => setRequestsTab('incoming')}
          >
            Requests ({incomingJoinRequests.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={requestsTab === 'joined'}
            className={`vd-requests-tab ${requestsTab === 'joined' ? 'vd-requests-tab--active' : ''}`}
            onClick={() => setRequestsTab('joined')}
          >
            Joined / Join by ID ({joinedVaults.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={requestsTab === 'admin'}
            className={`vd-requests-tab ${requestsTab === 'admin' ? 'vd-requests-tab--active' : ''}`}
            onClick={() => setRequestsTab('admin')}
          >
            Request to Admin ({adminRequests.length})
          </button>
        </div>

        {requestsTab === 'incoming' && (
          <div>
            {incomingJoinRequests.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                No incoming vault join requests, accepted users, or revoked access yet.
              </p>
            ) : (
              <>
                {pendingIncoming.length > 0 && (
                  <div className="vd-req-group">
                    <div className="vd-req-group__title">
                      Pending Requests ({pendingIncoming.length})
                    </div>
                    {pendingIncoming.map((req) => (
                      <div key={req.id} className="vd-req-card">
                        <div className="vd-req-card__info">
                          <strong style={{ fontSize: 13.5 }}>{req.memberName}</strong>
                          <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {req.memberEmail} · PENDING
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            icon="check"
                            onClick={() => respondToJoinRequest(req.id, 'approved')}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => respondToJoinRequest(req.id, 'rejected')}
                          >
                            Decline
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {acceptedIncoming.length > 0 && (
                  <div className="vd-req-group">
                    <div className="vd-req-group__title">
                      Accepted / Approved ({acceptedIncoming.length})
                    </div>
                    {acceptedIncoming.map((req) => (
                      <div key={req.id} className="vd-req-card">
                        <div className="vd-req-card__info">
                          <strong style={{ fontSize: 13.5 }}>{req.memberName}</strong>
                          <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {req.memberEmail} · ACCEPTED
                          </span>
                        </div>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => respondToJoinRequest(req.id, 'rejected')}
                        >
                          Revoke
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {revokedIncoming.length > 0 && (
                  <div className="vd-req-group">
                    <div className="vd-req-group__title">
                      Revoked / Declined ({revokedIncoming.length})
                    </div>
                    {revokedIncoming.map((req) => (
                      <div key={req.id} className="vd-req-card">
                        <div className="vd-req-card__info">
                          <strong style={{ fontSize: 13.5 }}>{req.memberName}</strong>
                          <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {req.memberEmail} · REVOKED
                          </span>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => respondToJoinRequest(req.id, 'approved')}
                        >
                          Re-Approve
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {requestsTab === 'joined' && (
          <div className="flex-col gap-3">
            <form className="flex-col gap-3" onSubmit={handleSendJoinRequest}>
              <div className="vd-field">
                <label htmlFor="join-owner-id" className="vd-field__label">
                  Join a Vault by Owner ID
                </label>
                <input
                  id="join-owner-id"
                  type="text"
                  className="vd-field__input mono"
                  placeholder="DOC-00002"
                  value={joinOwnerId}
                  onChange={(e) => setJoinOwnerId(e.target.value)}
                  autoComplete="off"
                />
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Enter the DocuCore ID of the account whose vault you want to join. The owner
                  will receive a request to accept or reject.
                </span>
              </div>
              <div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={sendingJoin || !joinOwnerId.trim()}
                >
                  {sendingJoin ? 'Sending…' : 'Send Join Request'}
                </Button>
              </div>
            </form>

            {joinedVaults.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                You are not part of any other user&rsquo;s vault yet. Send a join request using the
                owner&rsquo;s DocuCore ID above.
              </p>
            ) : (
              <div className="vd-req-group">
                {joinedVaults.map((j) => (
                  <div key={j.id} className="vd-req-card">
                    <div className="vd-req-card__info">
                      <strong style={{ fontSize: 13.5 }}>{j.ownerName || j.ownerEmail}</strong>
                      <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {j.ownerEmail} · {j.status === 'approved' ? 'ACCEPTED' : j.status === 'rejected' ? 'REVOKED' : 'PENDING'}
                      </span>
                    </div>
                    {j.status === 'approved' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setRequestsOpen(false);
                          setCurrentPage(PAGES.FILES);
                        }}
                      >
                        Open Shared Files
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {requestsTab === 'admin' && (
          <div className="flex-col gap-3">
            <form className="flex-col gap-3" onSubmit={handleSendAdminRequest}>
              <div className="vd-field">
                <label htmlFor="admin-req-type" className="vd-field__label">
                  Request Type
                </label>
                <select
                  id="admin-req-type"
                  className="vd-field__input"
                  value={reqType}
                  onChange={(e) => setReqType(e.target.value)}
                >
                  {ADMIN_REQUEST_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="vd-field">
                <label htmlFor="admin-req-target" className="vd-field__label">
                  Target User Email (optional)
                </label>
                <input
                  id="admin-req-target"
                  type="email"
                  className="vd-field__input"
                  placeholder="e.g. owner@docucore.app"
                  value={reqTargetEmail}
                  onChange={(e) => setReqTargetEmail(e.target.value)}
                />
              </div>

              <div className="vd-field">
                <label htmlFor="admin-req-message" className="vd-field__label">
                  Message to Admin
                </label>
                <input
                  id="admin-req-message"
                  type="text"
                  className="vd-field__input"
                  placeholder="Explain what you want to join, revoke, or update…"
                  value={reqMessage}
                  onChange={(e) => setReqMessage(e.target.value)}
                  required
                />
              </div>

              <div>
                <Button type="submit" variant="primary" size="md" disabled={sendingReq}>
                  {sendingReq ? 'Sending…' : 'Send Request to Admin'}
                </Button>
              </div>
            </form>

            {adminRequests.length > 0 && (
              <div className="vd-req-group" style={{ marginTop: 8 }}>
                <div className="vd-req-group__title">
                  Sent Requests to Admin ({adminRequests.length})
                </div>
                {adminRequests.map((r) => (
                  <div key={r.id} className="vd-req-card">
                    <div className="vd-req-card__info">
                      <strong style={{ fontSize: 13 }}>
                        {r.requestType}
                        {r.targetEmail ? ` → ${r.targetEmail}` : ''}
                      </strong>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {r.message}
                      </span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Status: {String(r.status || 'pending').toUpperCase()} ·{' '}
                        {formatRelativeTime(r.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

export default Header;
