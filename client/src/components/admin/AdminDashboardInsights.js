import React, { useMemo, useState } from 'react';
import { ADMIN_PAGES } from '../../utils/constants';
import { isDeviceSessionOnline } from '../../utils/deviceTracker';
import { formatBytes, formatDateTime, formatRelativeTime } from '../../utils/formatters';
import Button from '../common/Button';
import Icon from '../common/Icon';

const DEFAULT_QUOTA_BYTES = 512 * 1024 * 1024;

export function AdminDashboardInsights({
  usersList = [],
  allFiles = [],
  vaultJoins = [],
  shareLinks = [],
  activityLogs = [],
  deviceSessions = [],
  totalStorageUsed = 0,
  deviceBusyId = null,
  onToggleBlockDevice,
  onRenameDeviceSession,
  onRemoveDeviceSession,
  onNavigateTab,
}) {
  const [deviceFilter, setDeviceFilter] = useState('all');

  const deviceStats = useMemo(() => {
    const now = Date.now();
    const enriched = deviceSessions.map((s) => ({
      ...s,
      isOpen: isDeviceSessionOnline(s, now),
      isPhone: s.deviceType === 'Phone' || s.deviceType === 'Tablet',
    }));
    const openCount = enriched.filter((s) => s.isOpen).length;
    const phoneCount = enriched.filter((s) => s.isPhone).length;
    const blockedCount = enriched.filter((s) => s.blocked).length;

    const filtered = enriched.filter((s) => {
      if (deviceFilter === 'open') return s.isOpen;
      if (deviceFilter === 'phones') return s.isPhone;
      if (deviceFilter === 'blocked') return Boolean(s.blocked);
      return true;
    });

    return {
      total: enriched.length,
      openCount,
      phoneCount,
      blockedCount,
      filtered,
    };
  }, [deviceSessions, deviceFilter]);

  const healthMetrics = useMemo(() => {
    const totalAllocatedQuota = usersList.reduce(
      (sum, u) => sum + (Number(u.storageQuota) || DEFAULT_QUOTA_BYTES),
      0
    );
    const quotaPct =
      totalAllocatedQuota > 0
        ? Math.min(100, (totalStorageUsed / totalAllocatedQuota) * 100)
        : 0;

    let storedBinaryCount = 0;
    let metadataOnlyCount = 0;
    allFiles.forEach((f) => {
      const hasStoredBinary =
        Boolean(f.inlineDataUrl) || (Number(f.chunkCount) || 0) > 0;
      if (hasStoredBinary) storedBinaryCount += 1;
      else metadataOnlyCount += 1;
    });

    const approvedJoins = vaultJoins.filter((j) => j.status === 'approved').length;
    const pendingJoins = vaultJoins.filter((j) => !j.status || j.status === 'pending').length;
    const declinedJoins = vaultJoins.filter((j) => j.status === 'rejected').length;

    return {
      totalAllocatedQuota,
      quotaPct,
      storedBinaryCount,
      metadataOnlyCount,
      approvedJoins,
      pendingJoins,
      declinedJoins,
    };
  }, [usersList, allFiles, vaultJoins, totalStorageUsed]);

  const recentLogs = useMemo(() => activityLogs.slice(0, 5), [activityLogs]);

  return (
    <div className="vd-dash-grid">
      {/* Left: Live Phone & Device Tracking + Block Control */}
      <section className="card vd-panel">
        <div className="vd-panel__header">
          <div>
            <h3 className="vd-panel__title">Phone &amp; Device Tracking</h3>
            <p className="vd-page-head__sub">
              {deviceStats.openCount} open now &middot; {deviceStats.phoneCount} mobile/tablet &middot;{' '}
              {deviceStats.blockedCount} blocked
            </p>
          </div>
          <div className="vd-device-filters" role="group" aria-label="Filter tracked devices">
            <button
              type="button"
              className={`vd-device-filter-btn ${deviceFilter === 'all' ? 'vd-device-filter-btn--active' : ''}`}
              onClick={() => setDeviceFilter('all')}
            >
              All ({deviceStats.total})
            </button>
            <button
              type="button"
              className={`vd-device-filter-btn ${deviceFilter === 'open' ? 'vd-device-filter-btn--active' : ''}`}
              onClick={() => setDeviceFilter('open')}
            >
              Open ({deviceStats.openCount})
            </button>
            <button
              type="button"
              className={`vd-device-filter-btn ${deviceFilter === 'phones' ? 'vd-device-filter-btn--active' : ''}`}
              onClick={() => setDeviceFilter('phones')}
            >
              Phones ({deviceStats.phoneCount})
            </button>
            <button
              type="button"
              className={`vd-device-filter-btn ${deviceFilter === 'blocked' ? 'vd-device-filter-btn--active' : ''}`}
              onClick={() => setDeviceFilter('blocked')}
            >
              Blocked ({deviceStats.blockedCount})
            </button>
          </div>
        </div>

        {deviceStats.filtered.length === 0 ? (
          <div className="vd-chart-empty">
            {deviceStats.total === 0
              ? 'No signed-in phones or devices recorded yet. Active user sessions appear here automatically.'
              : 'No devices match this filter.'}
          </div>
        ) : (
          <div className="vd-recent-list">
            {deviceStats.filtered.map((session) => {
              const id = session.deviceId || session.id;
              const isBusy = deviceBusyId === id;
              const isBlocked = Boolean(session.blocked);
              const baseLabel = session.deviceLabel || 'Web Device';
              const sessionEmail = String(session.userEmail || '').toLowerCase();
              const directoryUser = usersList.find((user) => {
                const userUid = user.uid || user.id;
                const userEmail = String(user.email || '').toLowerCase();
                return (
                  (session.userUid && userUid === session.userUid) ||
                  (sessionEmail && userEmail === sessionEmail)
                );
              });
              const ownerName =
                directoryUser?.name?.trim() ||
                directoryUser?.displayName?.trim() ||
                session.userName?.trim();
              const displayTitle =
                session.customName ||
                (ownerName ? `${ownerName}'s ${baseLabel}` : baseLabel);
              const badgeStyle = isBlocked
                ? {
                    backgroundColor: 'var(--color-danger-soft)',
                    color: 'var(--color-danger)',
                  }
                : session.isOpen
                ? {
                    backgroundColor: 'var(--color-success-soft)',
                    color: 'var(--color-success)',
                  }
                : undefined;

              return (
                <div key={id} className="vd-recent-row">
                  <div className="vd-recent-row__main">
                    <span
                      className="vd-file-badge vd-file-badge--sm"
                      style={{
                        backgroundColor: isBlocked
                          ? 'var(--color-danger-soft)'
                          : session.isOpen
                          ? 'var(--color-success-soft)'
                          : 'var(--accent-soft)',
                        color: isBlocked
                          ? 'var(--color-danger)'
                          : session.isOpen
                          ? 'var(--color-success)'
                          : 'var(--accent-primary)',
                      }}
                    >
                      <Icon name={session.isPhone ? 'smartphone' : 'monitor'} size={15} />
                    </span>
                    <div className="truncate" style={{ flex: 1, minWidth: 0 }}>
                      <div className="flex items-center gap-2" style={{ minWidth: 0 }}>
                        <span className="truncate" style={{ fontWeight: 600, fontSize: 13.5 }}>
                          {displayTitle}
                        </span>
                        <span className="badge" style={badgeStyle}>
                          {isBlocked ? 'BLOCKED' : session.isOpen ? 'OPEN' : 'OFFLINE'}
                        </span>
                      </div>
                      <div
                        className="mono truncate"
                        style={{ fontSize: 11, color: 'var(--text-muted)' }}
                      >
                        {ownerName || 'User'} ({session.userEmail || '—'}) &middot;{' '}
                        {session.deviceType || 'Device'}
                        {session.screen ? ` · ${session.screen}` : ''} &middot;{' '}
                        {session.isOpen
                          ? 'Active now'
                          : formatRelativeTime(session.lastSeenAt || session.updatedAt)}
                      </div>
                      <div
                        className="mono truncate"
                        style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}
                      >
                        Opened:{' '}
                        {formatDateTime(session.lastOpenedAt || session.createdAt || session.lastSeenAt)}{' '}
                        &middot; Closed:{' '}
                        {session.isOpen
                          ? 'Currently open'
                          : session.lastClosedAt
                          ? formatDateTime(session.lastClosedAt)
                          : session.lastSeenAt
                          ? `Inactive (${formatDateTime(session.lastSeenAt)})`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2" style={{ flexShrink: 0 }}>
                    <button
                      type="button"
                      className="vd-action-icon"
                      disabled={Boolean(deviceBusyId)}
                      aria-label={`Rename device ${session.deviceLabel || id}`}
                      title="Rename phone or device"
                      onClick={() => onRenameDeviceSession?.(session)}
                    >
                      <Icon name="edit" size={14} />
                    </button>
                    {isBlocked ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="unlock"
                        loading={isBusy}
                        disabled={Boolean(deviceBusyId)}
                        aria-label={`Unblock device ${session.deviceLabel || id}`}
                        onClick={() => onToggleBlockDevice?.(session, false)}
                      >
                        Unblock
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        icon="lock"
                        loading={isBusy}
                        disabled={Boolean(deviceBusyId)}
                        aria-label={`Block device ${session.deviceLabel || id}`}
                        onClick={() => onToggleBlockDevice?.(session, true)}
                      >
                        Block
                      </Button>
                    )}
                    <button
                      type="button"
                      className="vd-action-icon"
                      disabled={Boolean(deviceBusyId)}
                      aria-label={`Remove device ${session.deviceLabel || id}`}
                      title="Remove device record"
                      onClick={() => onRemoveDeviceSession?.(session)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right Column: Health Summary, Audit Feed & Quick Actions */}
      <div className="flex-col gap-4">
        <section className="card vd-panel">
          <div className="vd-panel__header">
            <h3 className="vd-panel__title">System Health &amp; Governance</h3>
            <span
              className="badge"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              Local Studio Mode
            </span>
          </div>

          <div className="vd-chart-bar-item">
            <div className="vd-chart-bar-top">
              <span className="vd-chart-bar-name">Allocated User Quota Pool</span>
              <span className="mono vd-chart-bar-val">
                {formatBytes(totalStorageUsed)} / {formatBytes(healthMetrics.totalAllocatedQuota)} (
                {healthMetrics.quotaPct.toFixed(1)}%)
              </span>
            </div>
            <div className="vd-chart-bar-track">
              <div
                className="vd-chart-bar-fill"
                style={{
                  width: `${Math.max(totalStorageUsed > 0 ? 3 : 0, healthMetrics.quotaPct)}%`,
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
            </div>
          </div>

          <div className="vd-admin-summary-list">
            <div className="vd-admin-summary-row">
              <span>Vault Join Approvals</span>
              <div className="flex items-center gap-2">
                <span className="mono" style={{ fontSize: 11.5 }}>
                  {healthMetrics.approvedJoins} approved &middot; {healthMetrics.pendingJoins}{' '}
                  pending
                  {healthMetrics.declinedJoins > 0
                    ? ` · ${healthMetrics.declinedJoins} declined`
                    : ''}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigateTab(ADMIN_PAGES.USERS)}
                >
                  Manage
                </Button>
              </div>
            </div>

            <div className="vd-admin-summary-row">
              <span>File Storage Status</span>
              <span className="mono" style={{ fontSize: 11.5 }}>
                {healthMetrics.storedBinaryCount} with binary &middot;{' '}
                {healthMetrics.metadataOnlyCount} metadata-only
              </span>
            </div>

            <div className="vd-admin-summary-row">
              <span>Active Share Links</span>
              <div className="flex items-center gap-2">
                <span className="mono" style={{ fontSize: 11.5 }}>
                  {shareLinks.length} active
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigateTab(ADMIN_PAGES.SHARES)}
                >
                  Inspect
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="card vd-panel">
          <div className="vd-panel__header">
            <h3 className="vd-panel__title">Recent Audit Activity</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigateTab(ADMIN_PAGES.ACTIVITY)}
            >
              View Logs
            </Button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="vd-chart-empty">No recent audit events recorded yet.</div>
          ) : (
            <div className="vd-recent-list">
              {recentLogs.map((log) => (
                <div key={log.id} className="vd-recent-row">
                  <div className="truncate" style={{ minWidth: 0 }}>
                    <div className="truncate" style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {log.action} &middot; {log.targetName || log.targetType}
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

        <section className="card vd-panel">
          <h3 className="vd-panel__title">Quick Admin Actions</h3>
          <div className="vd-admin-quick-grid">
            <Button
              variant="secondary"
              size="sm"
              icon="shield"
              onClick={() => onNavigateTab(ADMIN_PAGES.USERS)}
            >
              User Directory
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon="file-text"
              onClick={() => onNavigateTab(ADMIN_PAGES.FILES)}
            >
              All User Files
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon="move"
              onClick={() => onNavigateTab(ADMIN_PAGES.SHARES)}
            >
              Shared Tokens
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon="info"
              onClick={() => onNavigateTab(ADMIN_PAGES.ACTIVITY)}
            >
              Activity Trail
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon="settings"
              onClick={() => onNavigateTab(ADMIN_PAGES.SETTINGS)}
            >
              Portal Settings
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default AdminDashboardInsights;
