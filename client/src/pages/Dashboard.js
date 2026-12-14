import React, { useMemo, useRef } from 'react';
import { useFiles } from '../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES, PAGES } from '../utils/constants';
import { formatBytes, formatRelativeTime } from '../utils/formatters';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import Icon from '../components/common/Icon';
import './Pages.css';

export function Dashboard() {
  const {
    activeItems,
    starredItems,
    incomingJoinRequests,
    storageUsed,
    storageQuota,
    setCurrentPage,
    setPreviewItem,
    openInEditor,
    openFolder,
    uploadFiles,
    downloadItem,
  } = useFiles();

  const quickFileInputRef = useRef(null);

  const stats = useMemo(() => {
    const files = activeItems.filter((i) => i.type === 'file');
    const folders = activeItems.filter((i) => i.type === 'folder');
    const recentFiles = [...files]
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 6);

    const byCategory = {};
    files.forEach((f) => {
      const cat = f.category || FILE_CATEGORIES.OTHER;
      if (!byCategory[cat]) byCategory[cat] = { count: 0, bytes: 0 };
      byCategory[cat].count += 1;
      byCategory[cat].bytes += Number(f.size) || 0;
    });

    const categoryRows = Object.entries(byCategory)
      .sort((a, b) => b[1].bytes - a[1].bytes)
      .map(([cat, data]) => ({
        category: cat,
        ...data,
        meta: CATEGORY_META[cat] || CATEGORY_META[FILE_CATEGORIES.OTHER],
        pct: storageUsed > 0 ? (data.bytes / storageUsed) * 100 : 0,
      }));

    return {
      totalFiles: files.length,
      totalFolders: folders.length,
      totalStarred: starredItems.length,
      recentFiles,
      categoryRows,
    };
  }, [activeItems, starredItems, storageUsed]);

  const handleUploadPick = async (event) => {
    const { files } = event.target;
    if (files && files.length > 0) {
      await uploadFiles(files, null);
      event.target.value = '';
    }
  };

  return (
    <>
      <div className="vd-page-head">
        <div>
          <h2 className="vd-page-head__title">Studio Overview</h2>
          <p className="vd-page-head__sub">
            Local vault diagnostics, category distribution, and recent activity.
          </p>
        </div>

        <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
          <input
            ref={quickFileInputRef}
            type="file"
            multiple
            className="sr-only"
            onChange={handleUploadPick}
          />
          <Button
            variant="secondary"
            size="md"
            icon="folder"
            onClick={() => openFolder(null)}
          >
            Open My Files
          </Button>
          <Button
            variant="primary"
            size="md"
            icon="upload"
            onClick={() => quickFileInputRef.current?.click()}
          >
            Upload Files
          </Button>
        </div>
      </div>

      {/* Pending Vault Join Banner */}
      {incomingJoinRequests.some((r) => r.status === 'pending') && (
        <div className="vd-search-banner">
          <span>
            <strong>
              {incomingJoinRequests.filter((r) => r.status === 'pending').length} Pending Vault Join
              Approval
            </strong>{' '}
            — An admin assigned a user to access your files.
          </span>
          <Button variant="primary" size="sm" onClick={() => setCurrentPage(PAGES.FILES)}>
            Review in My Files
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="vd-kpi-grid">
        <div className="card vd-kpi-card">
          <div>
            <div className="vd-kpi-card__label">Total Files</div>
            <div className="vd-kpi-card__value">{stats.totalFiles}</div>
          </div>
          <div
            className="vd-kpi-card__icon"
            style={{ backgroundColor: 'var(--cat-code-soft)', color: 'var(--cat-code)' }}
          >
            <Icon name="file" size={20} />
          </div>
        </div>

        <div className="card vd-kpi-card">
          <div>
            <div className="vd-kpi-card__label">Folders</div>
            <div className="vd-kpi-card__value">{stats.totalFolders}</div>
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
            <div className="vd-kpi-card__label">Starred Items</div>
            <div className="vd-kpi-card__value">{stats.totalStarred}</div>
          </div>
          <div
            className="vd-kpi-card__icon"
            style={{ backgroundColor: 'var(--color-warning-soft)', color: 'var(--color-star)' }}
          >
            <Icon name="star" size={20} filled />
          </div>
        </div>

        <div className="card vd-kpi-card">
          <div>
            <div className="vd-kpi-card__label">Storage Used</div>
            <div className="vd-kpi-card__value">{formatBytes(storageUsed)}</div>
          </div>
          <div
            className="vd-kpi-card__icon"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
          >
            <Icon name="hard-drive" size={20} />
          </div>
        </div>
      </div>

      <div className="vd-dash-grid">
        {/* Recent Files */}
        <section className="card vd-panel">
          <div className="vd-panel__header">
            <h3 className="vd-panel__title">Recent Files</h3>
            <Button variant="ghost" size="sm" onClick={() => setCurrentPage(PAGES.FILES)}>
              View All
            </Button>
          </div>

          {stats.recentFiles.length === 0 ? (
            <EmptyState
              icon="file"
              title="No files yet"
              subtitle="Upload files from your computer to inspect and organize them in DocuCore."
              actionLabel="Upload Files"
              actionIcon="upload"
              onAction={() => quickFileInputRef.current?.click()}
            />
          ) : (
            <div className="vd-recent-list">
              {stats.recentFiles.map((file) => {
                const meta =
                  CATEGORY_META[file.category] || CATEGORY_META[FILE_CATEGORIES.OTHER];
                return (
                  <div key={file.id} className="vd-recent-row">
                    <button
                      type="button"
                      className="vd-recent-row__main"
                      onClick={() => setPreviewItem(file)}
                    >
                      <span
                        className="vd-file-badge vd-file-badge--sm"
                        style={{ backgroundColor: meta.soft, color: meta.color }}
                      >
                        <Icon name={meta.icon} size={15} />
                      </span>
                      <div className="truncate" style={{ flex: 1, minWidth: 0 }}>
                        <div className="truncate" style={{ fontWeight: 600, fontSize: 13.5 }}>
                          {file.name}
                        </div>
                        <div
                          className="mono truncate"
                          style={{ fontSize: 11, color: 'var(--text-muted)' }}
                        >
                          {formatBytes(file.size)} · {formatRelativeTime(file.updatedAt)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1" style={{ flexShrink: 0 }}>
                      <button
                        type="button"
                        className="vd-action-icon"
                        onClick={() => openInEditor(file)}
                        aria-label={`View and edit ${file.name}`}
                        title="View & Edit in Doc Studio"
                      >
                        <Icon name="file-text" size={15} />
                      </button>
                      <button
                        type="button"
                        className="vd-action-icon"
                        onClick={() => setPreviewItem(file)}
                        aria-label={`Preview ${file.name}`}
                        title="Preview"
                      >
                        <Icon name="eye" size={15} />
                      </button>
                      <button
                        type="button"
                        className="vd-action-icon"
                        onClick={() => downloadItem(file.id)}
                        aria-label={`Download ${file.name}`}
                        title="Download"
                      >
                        <Icon name="download" size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Storage Breakdown + Quick Actions */}
        <div className="flex-col gap-4">
          <section className="card vd-panel">
            <div className="vd-panel__header">
              <h3 className="vd-panel__title">Storage by Category</h3>
              <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {formatBytes(storageUsed)} / {formatBytes(storageQuota, 0)}
              </span>
            </div>

            <div className="vd-breakdown-bar">
              {stats.categoryRows.map((row) => (
                <div
                  key={row.category}
                  style={{
                    width: `${Math.max(row.pct, 2)}%`,
                    backgroundColor: row.meta.color,
                  }}
                  title={`${row.meta.label}: ${formatBytes(row.bytes)}`}
                />
              ))}
            </div>

            {stats.categoryRows.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                No storage consumed yet.
              </p>
            ) : (
              <div className="vd-breakdown-list">
                {stats.categoryRows.map((row) => (
                  <div key={row.category} className="vd-breakdown-row">
                    <span className="vd-breakdown-row__left">
                      <span
                        className="vd-storage__dot"
                        style={{ backgroundColor: row.meta.color }}
                      />
                      <span>{row.meta.label}</span>
                      <span className="badge">{row.count}</span>
                    </span>
                    <span className="vd-breakdown-row__right">{formatBytes(row.bytes)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card vd-panel">
            <h3 className="vd-panel__title">Quick Actions</h3>
            <div className="vd-quick-actions">
              <Button
                variant="secondary"
                icon="file-text"
                onClick={() => openInEditor(null)}
              >
                New Doc
              </Button>
              <Button
                variant="secondary"
                icon="star"
                onClick={() => setCurrentPage(PAGES.STARRED)}
              >
                Starred ({starredItems.length})
              </Button>
              <Button
                variant="secondary"
                icon="settings"
                onClick={() => setCurrentPage(PAGES.SETTINGS)}
              >
                Preferences
              </Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export default Dashboard;
