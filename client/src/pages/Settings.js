import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useFiles } from '../hooks/useFiles';
import { SORT_OPTIONS } from '../utils/constants';
import { formatBytes } from '../utils/formatters';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Icon from '../components/common/Icon';
import { useInstallPrompt } from '../context/InstallPromptContext';
import './Pages.css';

export function Settings() {
  const { user } = useAuth();
  const {
    theme,
    setTheme,
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    items,
    storageUsed,
    storageQuota,
    exportBackup,
    clearAllData,
  } = useFiles();

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const { canInstall, isInstalled, promptInstall } = useInstallPrompt();

  return (
    <>
      <div className="vd-page-head">
        <div>
          <h2 className="vd-page-head__title">Settings</h2>
          <p className="vd-page-head__sub">
            Customize workspace appearance, defaults, and inspect local storage diagnostics.
          </p>
        </div>
      </div>

      <div className="vd-settings-grid">
        {/* Account & DocuCore ID */}
        <section className="card vd-panel">
          <div>
            <h3 className="vd-panel__title">Account &amp; DocuCore ID</h3>
            <p className="vd-page-head__sub">
              Share your ID with another user so they can request access to your vault.
            </p>
          </div>

          <div className="vd-breakdown-list">
            <div className="vd-breakdown-row">
              <span className="vd-breakdown-row__left">Name</span>
              <span className="vd-breakdown-row__right">{user?.name || '—'}</span>
            </div>
            <div className="vd-breakdown-row">
              <span className="vd-breakdown-row__left">Email</span>
              <span className="vd-breakdown-row__right">{user?.email || '—'}</span>
            </div>
            <div className="vd-breakdown-row">
              <span className="vd-breakdown-row__left">DocuCore ID</span>
              <span className="vd-breakdown-row__right mono">{user?.docId || 'Assigning…'}</span>
            </div>
            <div className="vd-breakdown-row">
              <span className="vd-breakdown-row__left">Workspace Mode</span>
              <span className="vd-breakdown-row__right">
                Local Vault
              </span>
            </div>
          </div>
        </section>

        {/* Theme */}
        <section className="card vd-panel">
          <div>
            <h3 className="vd-panel__title">Appearance</h3>
            <p className="vd-page-head__sub">Choose your preferred studio surface theme.</p>
          </div>

          <div className="vd-theme-choices">
            <button
              type="button"
              className={`vd-choice-card ${theme === 'light' ? 'vd-choice-card--active' : ''}`}
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
            >
              <Icon name="sun" size={18} />
              <div>
                <div className="vd-choice-card__title">Light</div>
                <div className="vd-choice-card__sub">Crisp archival paper</div>
              </div>
            </button>

            <button
              type="button"
              className={`vd-choice-card ${theme === 'dark' ? 'vd-choice-card--active' : ''}`}
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
            >
              <Icon name="moon" size={18} />
              <div>
                <div className="vd-choice-card__title">Dark</div>
                <div className="vd-choice-card__sub">Low-glare studio</div>
              </div>
            </button>
          </div>
        </section>

        {/* Default View & Sort */}
        <section className="card vd-panel">
          <div>
            <h3 className="vd-panel__title">Explorer Defaults</h3>
            <p className="vd-page-head__sub">
              Set the default layout and sorting order for My Files.
            </p>
          </div>

          <div className="vd-theme-choices">
            <button
              type="button"
              className={`vd-choice-card ${
                viewMode === 'grid' ? 'vd-choice-card--active' : ''
              }`}
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
            >
              <Icon name="grid" size={18} />
              <div>
                <div className="vd-choice-card__title">Grid View</div>
                <div className="vd-choice-card__sub">Visual card layout</div>
              </div>
            </button>

            <button
              type="button"
              className={`vd-choice-card ${
                viewMode === 'list' ? 'vd-choice-card--active' : ''
              }`}
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
            >
              <Icon name="list" size={18} />
              <div>
                <div className="vd-choice-card__title">List View</div>
                <div className="vd-choice-card__sub">Aligned metadata table</div>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="settings-sort-by" className="vd-field__label" style={{ margin: 0 }}>
              Default Sort
            </label>
            <select
              id="settings-sort-by"
              className="vd-field__input"
              style={{ width: 'auto', height: 36 }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Default sort direction"
              className="vd-field__input"
              style={{ width: 'auto', height: 36 }}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
        </section>

        {/* Installable web app */}
        <section className="card vd-panel">
          <div>
            <h3 className="vd-panel__title">Install DocuCore</h3>
            <p className="vd-page-head__sub">
              Add DocuCore to your device for a full-screen app experience.
            </p>
          </div>

          {isInstalled ? (
            <p className="vd-page-head__sub">DocuCore is installed on this device.</p>
          ) : canInstall ? (
            <div>
              <Button variant="primary" icon="download" onClick={promptInstall}>
                Install DocuCore
              </Button>
            </div>
          ) : (
            <p className="vd-page-head__sub">
              On iPhone or iPad, open this site in Safari, tap Share, then Add to Home Screen. On
              Android, open it in Chrome and choose Install app from the browser menu.
            </p>
          )}
        </section>

        {/* Storage Diagnostics & Backup */}
        <section className="card vd-panel">
          <div>
            <h3 className="vd-panel__title">Storage Diagnostics & Backup</h3>
            <p className="vd-page-head__sub">
              Inspect IndexedDB + localStorage footprint and export a JSON metadata snapshot.
            </p>
          </div>

          <div className="vd-breakdown-list">
            <div className="vd-breakdown-row">
              <span className="vd-breakdown-row__left">Total Indexed Items</span>
              <span className="vd-breakdown-row__right">{items.length}</span>
            </div>
            <div className="vd-breakdown-row">
              <span className="vd-breakdown-row__left">Quota Consumed</span>
              <span className="vd-breakdown-row__right">
                {formatBytes(storageUsed)} / {formatBytes(storageQuota, 0)}
              </span>
            </div>
          </div>

          <div>
            <Button variant="secondary" icon="download" onClick={exportBackup}>
              Export Metadata Backup (.json)
            </Button>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="card vd-panel vd-danger-card">
          <div>
            <h3 className="vd-panel__title" style={{ color: 'var(--color-danger)' }}>
              Danger Zone
            </h3>
            <p className="vd-page-head__sub">
              Erase all files, folders, IndexedDB blobs, and saved preferences from this browser.
            </p>
          </div>

          <div>
            <Button
              variant="danger"
              icon="trash"
              onClick={() => setConfirmClearOpen(true)}
            >
              Clear All Data
            </Button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={clearAllData}
        title="Clear All DocuCore Data"
        message="This will permanently erase every file, folder, binary blob in IndexedDB, and custom settings. This action cannot be undone."
        confirmLabel="Erase Everything"
        variant="danger"
      />
    </>
  );
}

export default Settings;
