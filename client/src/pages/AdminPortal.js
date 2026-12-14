import React, { useCallback, useEffect, useMemo, useState } from 'react';
import fileLogo from '../assets/filelogo.png';
import { useAuth } from '../hooks/useAuth';
import { adminApi } from '../api/adminApi';
import {
  deleteDeviceSessionByAdmin,
  deleteUserByAdmin,
  deleteVaultJoin,
  fetchAllDeviceSessionsForAdmin,
  fetchAllVaultJoins,
  fetchUsersDirectoryWithStatus,
  getLocalDeviceSessions,
  isAllowlistedAdminEmail,
  isAllowlistedAdminUid,
  renameDeviceSessionByAdmin,
  setDeviceBlockedByAdmin,
  updateUserByAdmin,
} from '../local/store';
import { resolveFileBlobForDownload } from '../local/files';
import { getFileBlob, saveFileBlob } from '../utils/db';
import { getMetadata } from '../utils/storage';
import { ADMIN_PAGES, ADMIN_ROUTE_PATH } from '../utils/constants';
import { formatBytes, formatDate, formatRelativeTime } from '../utils/formatters';
import { triggerDownload, triggerUrlDownload } from '../utils/fileHelpers';
import AdminDashboardInsights from '../components/admin/AdminDashboardInsights';
import AdminTelemetryCharts from '../components/admin/AdminTelemetryCharts';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import { Spinner } from '../components/common/LoadingOverlay';
import InputModal from '../components/common/InputModal';
import Modal from '../components/common/Modal';
import './Pages.css';
import './AdminPortal.css';

const ADMIN_NAV = [
  { id: ADMIN_PAGES.DASHBOARD, label: 'Dashboard', icon: 'dashboard' },
  { id: ADMIN_PAGES.USERS, label: 'Users & Access', icon: 'shield' },
  { id: ADMIN_PAGES.FILES, label: 'Vault Files', icon: 'file-text' },
  { id: ADMIN_PAGES.SHARES, label: 'Share Links', icon: 'move' },
  { id: ADMIN_PAGES.ACTIVITY, label: 'Audit Logs', icon: 'info' },
  { id: ADMIN_PAGES.SETTINGS, label: 'Admin Settings', icon: 'settings' },
];

const DEFAULT_STORAGE_QUOTA = 10 * 1024 * 1024 * 1024; // 10 GB

const QUOTA_OPTIONS = [
  { label: '512 MB', bytes: 512 * 1024 * 1024 },
  { label: '1 GB', bytes: 1024 * 1024 * 1024 },
  { label: '2 GB', bytes: 2 * 1024 * 1024 * 1024 },
  { label: '5 GB', bytes: 5 * 1024 * 1024 * 1024 },
  { label: '10 GB', bytes: 10 * 1024 * 1024 * 1024 },
  { label: '25 GB', bytes: 25 * 1024 * 1024 * 1024 },
  { label: '50 GB', bytes: 50 * 1024 * 1024 * 1024 },
  { label: '100 GB', bytes: 100 * 1024 * 1024 * 1024 },
];

export function AdminPortal() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState(ADMIN_PAGES.DASHBOARD);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'light'
  );
  const [searchText, setSearchText] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const [usersList, setUsersList] = useState([]);
  const [vaultJoins, setVaultJoins] = useState([]);
  const [allFiles, setAllFiles] = useState([]);
  const [downloadingFileId, setDownloadingFileId] = useState(null);
  const [allFolders, setAllFolders] = useState([]);
  const [shareLinks, setShareLinks] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [deviceSessions, setDeviceSessions] = useState([]);
  const [deviceBusyId, setDeviceBusyId] = useState(null);
  const [renamingDevice, setRenamingDevice] = useState(null);

  // Double-click User Details & Edit Modal state
  const [editingUser, setEditingUser] = useState(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editUserQuota, setEditUserQuota] = useState(512 * 1024 * 1024);
  const [savingUserEdit, setSavingUserEdit] = useState(false);

  // Delete User Confirmation Modal state
  const [deletingUser, setDeletingUser] = useState(null);
  const [deletingUserBusy, setDeletingUserBusy] = useState(false);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const loadSystemData = useCallback(async () => {
    setLoadingData(true);
    try {
      const directoryResult = await fetchUsersDirectoryWithStatus().catch((err) => ({
        users: [],
        cloudConnected: false,
        cloudCount: 0,
        error: err?.code || err?.message || 'unavailable',
      }));

      // Only list normal users here (exclude Admin accounts like admin@docucore.web)
      const regularUsers = (directoryResult.users || []).filter(
        (u) =>
          u.role !== 'admin' &&
          !isAllowlistedAdminEmail(u.email) &&
          !isAllowlistedAdminUid(u.uid || u.id)
      );

      const [joins, devices, remoteWorkspace, remoteShares, remoteActivity] = await Promise.all([
        fetchAllVaultJoins().catch(() => []),
        fetchAllDeviceSessionsForAdmin(regularUsers).catch(() => []),
        user?.isDemo ? Promise.resolve(null) : adminApi.listFiles().catch(() => null),
        user?.isDemo ? Promise.resolve(null) : adminApi.listShares().catch(() => null),
        user?.isDemo ? Promise.resolve(null) : adminApi.getActivity().catch(() => null),
      ]);

      const localItems = getMetadata();
      const ownerUid = user?.uid || 'local-studio-user';
      const files = remoteWorkspace?.data?.files || localItems
        .filter((i) => i.type === 'file')
        .map((i) => ({ owner: ownerUid, ...i }));
      const folders = remoteWorkspace?.data?.folders || localItems
        .filter((i) => i.type === 'folder')
        .map((i) => ({ owner: ownerUid, ...i }));

      setUsersList(regularUsers);
      setVaultJoins(joins);
      setAllFiles(files);
      setAllFolders(folders);
      setShareLinks(remoteShares?.data?.links || []);
      setActivityLogs(remoteActivity?.data?.logs || []);
      setDeviceSessions(devices);
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    loadSystemData();
  }, [loadSystemData]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'docucore_device_sessions') {
        setDeviceSessions(getLocalDeviceSessions());
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const totalStorageUsed = useMemo(
    () => allFiles.reduce((sum, f) => sum + (Number(f.size) || 0), 0),
    [allFiles]
  );

  const normalizedQuery = searchText.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    if (!normalizedQuery) return usersList;
    return usersList.filter(
      (u) =>
        (u.email || '').toLowerCase().includes(normalizedQuery) ||
        (u.name || '').toLowerCase().includes(normalizedQuery)
    );
  }, [usersList, normalizedQuery]);

  const filteredFiles = useMemo(() => {
    if (!normalizedQuery) return allFiles;
    return allFiles.filter((f) => (f.name || '').toLowerCase().includes(normalizedQuery));
  }, [allFiles, normalizedQuery]);

  const handleRemoveJoin = async (joinId) => {
    await deleteVaultJoin(joinId);
    setVaultJoins((prev) => prev.filter((j) => j.id !== joinId));
    setStatusNotice('Vault join access removed.');
  };

  const handleQuotaChange = async (targetUser, bytes) => {
    try {
      await updateUserByAdmin(targetUser.id || targetUser.uid, {
        storageQuota: Number(bytes),
      });
      setUsersList((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid ? { ...u, storageQuota: Number(bytes) } : u
        )
      );
      setStatusNotice(`Updated storage quota for ${targetUser.email}.`);
    } catch {
      setStatusNotice('Failed to update storage quota.');
    }
  };

  const openEditUserModal = (targetUser) => {
    setEditingUser(targetUser);
    setEditUserName(targetUser.name || '');
    setEditUserEmail(targetUser.email || '');
    setEditUserPassword(targetUser.managedPassword || '');
    setShowEditPassword(false);
    setEditUserQuota(targetUser.storageQuota || DEFAULT_STORAGE_QUOTA);
  };

  const handleSaveEditedUser = async (event) => {
    event.preventDefault();
    if (!editingUser) return;

    const trimmedName = editUserName.trim();
    const trimmedEmail = editUserEmail.trim().toLowerCase();
    const trimmedPassword = editUserPassword;

    if (!trimmedName || !trimmedEmail) {
      setStatusNotice('Name and email are required.');
      return;
    }
    if (isAllowlistedAdminEmail(trimmedEmail)) {
      setStatusNotice('Cannot assign the Admin email to a standard user.');
      return;
    }
    if (trimmedPassword && trimmedPassword.length < 6) {
      setStatusNotice('Password must be at least 6 characters.');
      return;
    }

    setSavingUserEdit(true);
    try {
      const updates = {
        name: trimmedName,
        email: trimmedEmail,
        storageQuota: Number(editUserQuota),
        ...(trimmedPassword ? { newPassword: trimmedPassword } : {}),
      };

      await updateUserByAdmin(editingUser.id || editingUser.uid, updates);

      setUsersList((prev) =>
        prev.map((u) =>
          u.uid === editingUser.uid || u.id === editingUser.id
            ? { ...u, name: trimmedName, email: trimmedEmail, storageQuota: Number(editUserQuota), updatedAt: Date.now() }
            : u
        )
      );
      setEditUserPassword('');
      setStatusNotice(`Updated ${trimmedEmail}.`);
      setEditingUser(null);
    } catch (err) {
      setStatusNotice(err?.message || 'Failed to update user details.');
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleRevokeShare = async (linkId) => {
    try {
      if (!user?.isDemo) await adminApi.revokeShare(linkId);
      setShareLinks((prev) => prev.filter((l) => l.id !== linkId));
      setStatusNotice('Share link revoked.');
    } catch (err) {
      setStatusNotice(err?.message || 'Failed to revoke share link.');
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser || deletingUserBusy) return;
    const targetUid = deletingUser.uid || deletingUser.id;
    const targetEmail = deletingUser.email || targetUid;
    if (isAllowlistedAdminUid(targetUid) || isAllowlistedAdminEmail(targetEmail)) {
      setStatusNotice('Cannot delete the primary Admin account.');
      setDeletingUser(null);
      return;
    }

    setDeletingUserBusy(true);
    try {
      await deleteUserByAdmin(targetUid);

      setUsersList((prev) => prev.filter((u) => (u.uid || u.id) !== targetUid));
      setVaultJoins((prev) =>
        prev.filter((j) => j.memberUid !== targetUid && j.ownerUid !== targetUid)
      );
      setAllFiles((prev) => prev.filter((f) => f.owner !== targetUid));
      setAllFolders((prev) => prev.filter((f) => f.owner !== targetUid));
      setShareLinks((prev) => prev.filter((l) => l.owner !== targetUid));
      if (editingUser && (editingUser.uid || editingUser.id) === targetUid) {
        setEditingUser(null);
      }
      setDeletingUser(null);
      setStatusNotice(`Deleted user ${targetEmail}.`);
    } catch (err) {
      setStatusNotice(err?.message || `Failed to delete user ${targetEmail}.`);
    } finally {
      setDeletingUserBusy(false);
    }
  };

  const handleDownloadUserFile = async (file) => {
    if (!file || downloadingFileId) return;
    setDownloadingFileId(file.id);
    try {
      if (!user?.isDemo) {
        const result = await adminApi.getFileDownloadUrl(file.id);
        triggerUrlDownload(result.data.downloadUrl, file.name);
        setStatusNotice(`Downloading "${file.name}".`);
        return;
      }
      const blob = await resolveFileBlobForDownload(file, {
        getLocalBlob: getFileBlob,
        saveLocalBlob: saveFileBlob,
      });
      if (blob) {
        triggerDownload(blob, file.name);
        setStatusNotice(`Downloading "${file.name}".`);
        return;
      }
      if (file.downloadUrl) {
        triggerUrlDownload(file.downloadUrl, file.name);
        setStatusNotice(`Downloading "${file.name}".`);
        return;
      }
      setStatusNotice(`File binary for "${file.name}" was not found in storage.`);
    } catch {
      setStatusNotice(`Failed to download "${file.name}".`);
    } finally {
      setDownloadingFileId(null);
    }
  };

  const handleToggleBlockDevice = async (session, nextBlocked) => {
    const id = session?.deviceId || session?.id;
    if (!id) return;
    setDeviceBusyId(id);
    try {
      await setDeviceBlockedByAdmin(id, nextBlocked, session.userUid);
      setDeviceSessions((prev) =>
        prev.map((s) =>
          (s.deviceId || s.id) === id
            ? {
                ...s,
                blocked: Boolean(nextBlocked),
                isOnline: nextBlocked ? false : s.isOnline,
                blockedAt: nextBlocked ? Date.now() : null,
                updatedAt: Date.now(),
              }
            : s
        )
      );
      setStatusNotice(
        nextBlocked
          ? `Blocked "${session.deviceLabel || id}" (${session.userEmail || 'user'}) — login is now disabled on this phone/device.`
          : `Unblocked "${session.deviceLabel || id}" — login access restored.`
      );
    } catch {
      setStatusNotice('Failed to update phone/device block status.');
    } finally {
      setDeviceBusyId(null);
    }
  };

  const handleRemoveDeviceSession = async (session) => {
    const id = session?.deviceId || session?.id;
    if (!id) return;
    setDeviceBusyId(id);
    try {
      await deleteDeviceSessionByAdmin(id, session.userUid);
      setDeviceSessions((prev) => prev.filter((s) => (s.deviceId || s.id) !== id));
      setStatusNotice(`Removed device record "${session.deviceLabel || id}".`);
    } catch {
      setStatusNotice('Failed to remove device record.');
    } finally {
      setDeviceBusyId(null);
    }
  };

  const handleRenameDeviceSession = async (session, customName) => {
    const id = session?.deviceId || session?.id;
    const trimmed = String(customName || '').trim();
    if (!id || !trimmed) return;
    setDeviceBusyId(id);
    try {
      await renameDeviceSessionByAdmin(id, trimmed, session.userUid);
      setDeviceSessions((prev) =>
        prev.map((s) =>
          (s.deviceId || s.id) === id
            ? {
                ...s,
                customName: trimmed,
                updatedAt: Date.now(),
              }
            : s
        )
      );
      setStatusNotice(`Renamed phone/device to "${trimmed}".`);
    } catch {
      setStatusNotice('Failed to rename phone/device.');
    } finally {
      setDeviceBusyId(null);
    }
  };

  const currentTabTitle = ADMIN_NAV.find((n) => n.id === activeTab)?.label || 'Admin Portal';

  return (
    <div className="vd-admin-shell">
      <aside
        className={`vd-sidebar ${sidebarOpen ? 'vd-sidebar--open' : ''}`}
        aria-label="Admin navigation"
      >
        <div className="vd-sidebar__top">
          <div className="vd-brand">
            <img src={fileLogo} alt="DocuCore Admin logo" className="vd-brand__logo" />
            <div className="vd-brand__text">
              <span className="vd-brand__name">DocuCore</span>
              <span className="vd-brand__tag">Admin Portal</span>
            </div>
          </div>

          <nav className="vd-nav">
            <div className="vd-nav__section-label">Administration</div>
            {ADMIN_NAV.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vd-nav__item ${isActive ? 'vd-nav__item--active' : ''}`}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="vd-nav__item-left">
                    <Icon name={item.icon} size={17} />
                    <span>{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="vd-sidebar__bottom">
          <div className="vd-user-card">
            <div className="vd-user-card__meta truncate">
              <span className="vd-user-card__name truncate">
                {user?.name || 'DocuCore Admin'}
              </span>
              <span className="vd-user-card__email truncate">{user?.email}</span>
            </div>
            <button type="button" className="vd-user-card__logout" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div
        className={`mobile-backdrop ${sidebarOpen ? 'mobile-backdrop--visible' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <header className="vd-header">
        <div className="vd-header__left">
          <button
            type="button"
            className="vd-header__menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin menu"
          >
            <Icon name="menu" size={18} />
          </button>
          <h1 className="vd-header__title truncate">{currentTabTitle}</h1>
          <span className="vd-admin-badge">
            <Icon name="shield" size={11} />
            <span>Self-Admin</span>
            <code className="mono">{ADMIN_ROUTE_PATH}</code>
          </span>
        </div>

        <div className="vd-header__center">
          <div className="vd-searchbar">
            <Icon name="search" size={16} className="vd-searchbar__icon" />
            <input
              type="search"
              className="vd-searchbar__input"
              placeholder="Search users or files…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
        </div>

        <div className="vd-header__actions">
          <Button variant="secondary" size="sm" onClick={loadSystemData}>
            Refresh
          </Button>
          <button
            type="button"
            className="vd-icon-btn"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
          </button>
        </div>
      </header>

      <main className="app-main">
        <div className="page-container">
          {statusNotice && (
            <div className="vd-search-banner">
              <span>{statusNotice}</span>
              <Button variant="ghost" size="sm" onClick={() => setStatusNotice('')}>
                Dismiss
              </Button>
            </div>
          )}

          {loadingData && (
            <div className="flex items-center gap-2" style={{ color: 'var(--accent-primary)' }}>
              <Spinner size="sm" />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Syncing workspace data…</span>
            </div>
          )}

          {activeTab === ADMIN_PAGES.DASHBOARD && (
            <>
              <div className="vd-page-head">
                <div>
                  <h2 className="vd-page-head__title">System Dashboard</h2>
                  <p className="vd-page-head__sub">
                    Real-time vault capacity, user quota telemetry, phone &amp; device tracking,
                    and audit insights.
                  </p>
                </div>
              </div>

              <div className="vd-kpi-grid">
                <div className="card vd-kpi-card">
                  <div>
                    <div className="vd-kpi-card__label">Registered Users</div>
                    <div className="vd-kpi-card__value">{usersList.length}</div>
                  </div>
                  <div
                    className="vd-kpi-card__icon"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                  >
                    <Icon name="shield" size={20} />
                  </div>
                </div>

                <div className="card vd-kpi-card">
                  <div>
                    <div className="vd-kpi-card__label">Vault Joins</div>
                    <div className="vd-kpi-card__value">{vaultJoins.length}</div>
                  </div>
                  <div
                    className="vd-kpi-card__icon"
                    style={{ backgroundColor: 'var(--cat-code-soft)', color: 'var(--cat-code)' }}
                  >
                    <Icon name="move" size={20} />
                  </div>
                </div>

                <div className="card vd-kpi-card">
                  <div>
                    <div className="vd-kpi-card__label">Total Files / Folders</div>
                    <div className="vd-kpi-card__value">
                      {allFiles.length} / {allFolders.length}
                    </div>
                  </div>
                  <div
                    className="vd-kpi-card__icon"
                    style={{ backgroundColor: 'var(--cat-folder-soft)', color: 'var(--cat-folder)' }}
                  >
                    <Icon name="folder" size={20} filled />
                  </div>
                </div>

                <div className="card vd-kpi-card">
                  <div>
                    <div className="vd-kpi-card__label">Vault Storage Used</div>
                    <div className="vd-kpi-card__value">{formatBytes(totalStorageUsed)}</div>
                  </div>
                  <div
                    className="vd-kpi-card__icon"
                    style={{ backgroundColor: 'var(--color-warning-soft)', color: 'var(--color-warning)' }}
                  >
                    <Icon name="hard-drive" size={20} />
                  </div>
                </div>
              </div>
              {/* 3 Aesthetic vault RAM, Quota & Vault Distribution Charts */}
              <AdminTelemetryCharts
                usersList={usersList}
                allFiles={allFiles}
                allFolders={allFolders}
                vaultJoins={vaultJoins}
                totalStorageUsed={totalStorageUsed}
              />

              {/* Operational Dashboard Panels: Phone & Device Tracking, Health Summary, Audit Feed & Shortcuts */}
              <AdminDashboardInsights
                usersList={usersList}
                allFiles={allFiles}
                vaultJoins={vaultJoins}
                shareLinks={shareLinks}
                activityLogs={activityLogs}
                deviceSessions={deviceSessions}
                totalStorageUsed={totalStorageUsed}
                deviceBusyId={deviceBusyId}
                onToggleBlockDevice={handleToggleBlockDevice}
                onRenameDeviceSession={setRenamingDevice}
                onRemoveDeviceSession={handleRemoveDeviceSession}
                onNavigateTab={setActiveTab}
              />
            </>
          )}

          {activeTab === ADMIN_PAGES.USERS && (
            <>
              <section className="card vd-panel vd-users-panel">
                <div className="vd-panel__header">
                  <div>
                    <h3 className="vd-panel__title">
                      Users &amp; Access Control ({filteredUsers.length})
                    </h3>
                    <p className="vd-page-head__sub">
                      Manage accounts, storage limits, and user access.
                    </p>
                  </div>
                </div>

                <div className="vd-list-wrap">
                  <table className="vd-file-table vd-users-table">
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th>Used</th>
                        <th>Quota</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr
                          key={u.uid || u.id}
                          className="vd-file-row vd-user-row"
                          onDoubleClick={() => openEditUserModal(u)}
                          title="Open account details"
                        >
                          <td>
                            <div className="vd-user-account">
                              <span className="vd-user-avatar" aria-hidden="true">
                                {(u.name || u.email || 'User')
                                  .trim()
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((part) => part[0])
                                  .join('')
                                  .toUpperCase()}
                              </span>
                              <span className="vd-user-account__details">
                                <span className="vd-user-account__name">
                                  {u.name || 'User'}
                                </span>
                                <span className="vd-user-account__email">{u.email}</span>
                                <span className="vd-user-account__id">
                                  ID: {u.docId || '—'}
                                </span>
                              </span>
                            </div>
                          </td>
                          <td className="vd-file-row__meta">{formatBytes(u.storageUsed || 0)}</td>
                          <td>
                            <select
                              className="vd-sort-select"
                              aria-label={`Quota for ${u.email}`}
                              value={u.storageQuota || DEFAULT_STORAGE_QUOTA}
                              onClick={(e) => e.stopPropagation()}
                              onDoubleClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleQuotaChange(u, e.target.value)}
                            >
                              {QUOTA_OPTIONS.map((opt) => (
                                <option key={opt.bytes} value={opt.bytes}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <div
                              className="vd-file-row__actions"
                              onDoubleClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                variant="secondary"
                                size="sm"
                                icon="edit"
                                aria-label={`Edit user ${u.email}`}
                                onClick={() => openEditUserModal(u)}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                icon="trash"
                                aria-label={`Delete user ${u.email}`}
                                onClick={() => setDeletingUser(u)}
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Vault Join Activity (read-only) */}
              <section className="card vd-panel">
                <div className="vd-panel__header">
                  <div>
                    <h3 className="vd-panel__title">
                      Vault Join Activity ({vaultJoins.length})
                    </h3>
                    <p className="vd-page-head__sub">
                      Users now request vault access themselves using the owner&rsquo;s DocuCore ID,
                      and the owner accepts or rejects the request from their account menu.
                    </p>
                  </div>
                </div>

                {vaultJoins.length > 0 && (
                  <div className="vd-list-wrap">
                    <table className="vd-file-table">
                      <thead>
                        <tr>
                          <th>Joined User</th>
                          <th>Main File Owner</th>
                          <th>Approval Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vaultJoins.map((j) => (
                          <tr key={j.id} className="vd-file-row">
                            <td>
                              <div style={{ fontWeight: 600 }}>{j.memberName}</div>
                              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {j.memberEmail}
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{j.ownerName}</div>
                              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {j.ownerEmail}
                              </div>
                            </td>
                            <td>
                              <span
                                className="badge"
                                style={
                                  j.status === 'approved'
                                    ? {
                                        backgroundColor: 'var(--color-success-soft)',
                                        color: 'var(--color-success)',
                                      }
                                    : j.status === 'rejected'
                                    ? {
                                        backgroundColor: 'var(--color-danger-soft)',
                                        color: 'var(--color-danger)',
                                      }
                                    : {
                                        backgroundColor: 'var(--color-warning-soft)',
                                        color: 'var(--color-warning)',
                                      }
                                }
                              >
                                {j.status === 'approved'
                                  ? 'APPROVED'
                                  : j.status === 'rejected'
                                  ? 'DECLINED'
                                  : 'PENDING OWNER APPROVAL'}
                              </span>
                            </td>
                            <td>
                              <div className="vd-file-row__actions">
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => handleRemoveJoin(j.id)}
                                >
                                  Remove
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === ADMIN_PAGES.FILES && (
            <section className="card vd-panel">
              <h3 className="vd-panel__title">All User Files ({filteredFiles.length})</h3>
              {filteredFiles.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  No files stored in the local vault yet.
                </p>
              ) : (
                <div className="vd-list-wrap">
                  <table className="vd-file-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Owner</th>
                        <th>Size</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFiles.map((f) => {
                        const ownerUser = usersList.find(
                          (u) => u.uid === f.owner || u.id === f.owner
                        );
                        const ownerLabel = ownerUser
                          ? `${ownerUser.name} (${ownerUser.email})`
                          : f.owner;
                        const isBusy = downloadingFileId === f.id;
                        return (
                          <tr key={f.id} className="vd-file-row">
                            <td style={{ fontWeight: 600 }}>{f.name}</td>
                            <td className="vd-file-row__meta">{ownerLabel}</td>
                            <td className="vd-file-row__meta">{formatBytes(f.size || 0)}</td>
                            <td>
                              <span className="badge">{f.trashed ? 'Trashed' : 'Active'}</span>
                            </td>
                            <td>
                              <div className="vd-file-row__actions">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon="download"
                                  loading={isBusy}
                                  disabled={Boolean(downloadingFileId)}
                                  aria-label={`Download ${f.name}`}
                                  onClick={() => handleDownloadUserFile(f)}
                                >
                                  {isBusy ? 'Downloading…' : 'Download'}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === ADMIN_PAGES.SHARES && (
            <section className="card vd-panel">
              <h3 className="vd-panel__title">Active Share Links ({shareLinks.length})</h3>
              {shareLinks.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  No active share links found.
                </p>
              ) : (
                <div className="vd-recent-list">
                  {shareLinks.map((link) => (
                    <div key={link.id} className="vd-recent-row">
                      <div>
                        <div className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                          /shared/{link.token}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {link.itemType} · {link.permission}
                        </div>
                      </div>
                      <Button variant="danger" size="sm" onClick={() => handleRevokeShare(link.id)}>
                        Revoke
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === ADMIN_PAGES.ACTIVITY && (
            <section className="card vd-panel">
              <h3 className="vd-panel__title">Audit Activity Logs</h3>
              {activityLogs.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  No audit events recorded yet.
                </p>
              ) : (
                <div className="vd-recent-list">
                  {activityLogs.map((log) => (
                    <div key={log.id} className="vd-recent-row">
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {log.action} · {log.targetName || log.targetType}
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {formatRelativeTime(log.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === ADMIN_PAGES.SETTINGS && (
            <section className="card vd-panel">
              <h3 className="vd-panel__title">Admin Portal Settings</h3>
              <p className="vd-page-head__sub">
                Account: <span className="mono">{user?.email}</span> · UID:{' '}
                <span className="mono">{user?.uid}</span>
              </p>
              <div className="flex items-center gap-3">
                <Button variant="secondary" onClick={toggleTheme}>
                  Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme
                </Button>
                <Button variant="danger" onClick={logout}>
                  Sign Out of Admin Portal
                </Button>
              </div>
            </section>
          )}
        </div>
      </main>


      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="User Details & Edit"
        size="lg"
        panelClassName="vd-user-modal"
        headerExtra={<span className="vd-admin-badge">Account settings</span>}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-user-form"
              variant="primary"
              disabled={savingUserEdit}
            >
              {savingUserEdit ? 'Saving…' : 'Save Changes'}
            </Button>
          </>
        }
      >
        {editingUser && (
          <form
            id="edit-user-form"
            className="flex-col gap-3 vd-user-edit-form"
            onSubmit={handleSaveEditedUser}
          >
            <div className="vd-user-details-summary">
              <div className="vd-user-details-meta">
                <span className="vd-user-details-label">User ID</span>
                <span className="vd-user-details-value mono truncate">
                  {editingUser.uid || editingUser.id}
                </span>
              </div>
              <div className="vd-user-details-meta">
                <span className="vd-user-details-label">Storage Used</span>
                <span className="vd-user-details-value">
                  {formatBytes(editingUser.storageUsed || 0)}
                </span>
              </div>
              <div className="vd-user-details-meta">
                <span className="vd-user-details-label">Account Type</span>
                <span className="vd-user-details-value">Standard User</span>
              </div>
              <div className="vd-user-details-meta">
                <span className="vd-user-details-label">Created</span>
                <span className="vd-user-details-value">
                  {editingUser.createdAt ? formatDate(editingUser.createdAt) : '—'}
                </span>
              </div>
            </div>

            <div className="vd-field">
              <label htmlFor="edit-user-name" className="vd-field__label">
                Full Name
              </label>
              <input
                id="edit-user-name"
                type="text"
                className="vd-field__input"
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                required
              />
            </div>

            <div className="vd-field">
              <label htmlFor="edit-user-email" className="vd-field__label">
                Email Address
              </label>
              <input
                id="edit-user-email"
                type="email"
                className="vd-field__input"
                value={editUserEmail}
                onChange={(e) => setEditUserEmail(e.target.value)}
                required
              />
            </div>

            <div className="vd-field">
              <label htmlFor="edit-user-password" className="vd-field__label">
                Password
              </label>
              <div className="vd-password-wrap">
                <input
                  id="edit-user-password"
                  type={showEditPassword ? 'text' : 'password'}
                  className="vd-field__input vd-password-input"
                  placeholder={
                    editingUser.managedPassword
                      ? 'Password'
                      : 'Not recorded yet — enter new password (6+ chars)'
                  }
                  value={editUserPassword}
                  onChange={(e) => setEditUserPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="vd-password-toggle"
                  onClick={() => setShowEditPassword((prev) => !prev)}
                  aria-label={showEditPassword ? 'Hide user password' : 'Show user password'}
                  title={showEditPassword ? 'Hide password' : 'Show password'}
                >
                  <Icon name={showEditPassword ? 'eye-off' : 'eye'} size={16} />
                </button>
              </div>
            </div>

            <div className="vd-field">
              <label htmlFor="edit-user-quota" className="vd-field__label">
                Storage Quota
              </label>
              <select
                id="edit-user-quota"
                className="vd-field__input"
                value={editUserQuota}
                onChange={(e) => setEditUserQuota(Number(e.target.value))}
              >
                {QUOTA_OPTIONS.map((opt) => (
                  <option key={opt.bytes} value={opt.bytes}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Delete User Modal */}
      <Modal
        isOpen={Boolean(deletingUser)}
        onClose={() => {
          if (!deletingUserBusy) setDeletingUser(null);
        }}
        title="Delete User Account"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeletingUser(null)}
              disabled={deletingUserBusy}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              icon="trash"
              loading={deletingUserBusy}
              onClick={handleConfirmDeleteUser}
            >
              {deletingUserBusy ? 'Deleting…' : 'Delete User'}
            </Button>
          </>
        }
      >
        {deletingUser && (
          <div className="flex-col gap-3">
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Are you sure you want to delete{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {deletingUser.name || deletingUser.email}
              </strong>{' '}
              (<span className="mono">{deletingUser.email}</span>)?
            </p>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-danger)' }}>
              This permanently removes the user profile, vault files, folders, and join links.
            </p>
          </div>
        )}
      </Modal>

      {/* Rename Phone / Device Modal */}
      <InputModal
        isOpen={Boolean(renamingDevice)}
        onClose={() => setRenamingDevice(null)}
        onSubmit={(value) => handleRenameDeviceSession(renamingDevice, value)}
        title="Rename Phone or Device"
        label="Phone or Device Name"
        initialValue={
          renamingDevice?.customName || renamingDevice?.deviceLabel || 'Web Device'
        }
        placeholder="e.g. Rina's iPhone 15 Pro"
        submitLabel="Save Name"
      />
    </div>
  );
}

export default AdminPortal;
