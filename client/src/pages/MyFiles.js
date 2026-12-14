import React, { useMemo, useState } from 'react';
import { useFiles } from '../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES } from '../utils/constants';
import { formatBytes, formatRelativeTime } from '../utils/formatters';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import Icon from '../components/common/Icon';
import InputModal from '../components/common/InputModal';
import FileGrid from '../components/files/FileGrid';
import FileList from '../components/files/FileList';
import FileToolbar from '../components/files/FileToolbar';
import FileUpload from '../components/files/FileUpload';
import MoveModal from '../components/files/MoveModal';
import '../components/files/Files.css';
import './Pages.css';

export function MyFiles() {
  const {
    activeItems,
    currentFolderId,
    searchQuery,
    setSearchQuery,
    viewMode,
    sortItems,
    createFolder,
    renameItem,
    softDelete,
    incomingJoinRequests,
    joinedVaults,
    joinedSharedFiles,
    respondToJoinRequest,
    setPreviewItem,
    downloadItem,
  } = useFiles();

  const [showUpload, setShowUpload] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState(null);
  const [moveTarget, setMoveTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = Boolean(normalizedQuery);

  const visibleItems = useMemo(() => {
    const filtered = isSearching
      ? activeItems.filter((item) => item.name.toLowerCase().includes(normalizedQuery))
      : activeItems.filter((item) => (item.parentId || null) === (currentFolderId || null));

    return sortItems(filtered);
  }, [activeItems, currentFolderId, isSearching, normalizedQuery, sortItems]);

  const approvedJoinedVaults = useMemo(
    () => joinedVaults.filter((j) => j.status === 'approved'),
    [joinedVaults]
  );

  return (
    <>
      <FileToolbar
        onNewFolder={() => setNewFolderOpen(true)}
        onToggleUpload={() => setShowUpload((prev) => !prev)}
        showUpload={showUpload}
      />

      {incomingJoinRequests.length > 0 && (
        <section className="card vd-panel">
          <div className="vd-panel__header">
            <div>
              <h3 className="vd-panel__title">Vault Join Approvals</h3>
              <p className="vd-page-head__sub">
                Users assigned by Admin to access and download your files.
              </p>
            </div>
          </div>
          <div className="vd-recent-list">
            {incomingJoinRequests.map((req) => (
              <div key={req.id} className="vd-recent-row">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="truncate" style={{ fontWeight: 600, fontSize: 13.5 }}>
                    {req.memberName}{' '}
                    <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      ({req.memberEmail})
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Status: <strong>{req.status.toUpperCase()}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2" style={{ flexShrink: 0 }}>
                  {req.status !== 'approved' && (
                    <Button
                      variant="primary"
                      size="sm"
                      icon="check"
                      onClick={() => respondToJoinRequest(req.id, 'approved')}
                    >
                      Approve
                    </Button>
                  )}
                  {req.status !== 'rejected' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => respondToJoinRequest(req.id, 'rejected')}
                    >
                      {req.status === 'approved' ? 'Revoke' : 'Decline'}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {approvedJoinedVaults.length > 0 && (
        <section className="card vd-panel">
          <div className="vd-panel__header">
            <div>
              <h3 className="vd-panel__title">Joined Vaults (Approved Shared Files)</h3>
              <p className="vd-page-head__sub">
                Files shared with you by{' '}
                {approvedJoinedVaults.map((v) => v.ownerName || v.ownerEmail).join(', ')}.
              </p>
            </div>
          </div>
          {joinedSharedFiles.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Approved access active — the main user has not uploaded cloud files yet.
            </p>
          ) : (
            <div className="vd-recent-list">
              {joinedSharedFiles.map((file) => {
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
                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {formatBytes(file.size)} · {formatRelativeTime(file.updatedAt)}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1" style={{ flexShrink: 0 }}>
                      <button
                        type="button"
                        className="vd-action-icon"
                        onClick={() => setPreviewItem(file)}
                        aria-label={`Preview shared ${file.name}`}
                        title="Preview"
                      >
                        <Icon name="eye" size={15} />
                      </button>
                      <button
                        type="button"
                        className="vd-action-icon"
                        onClick={() => downloadItem(file.id)}
                        aria-label={`Download shared ${file.name}`}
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
      )}

      {showUpload && !isSearching && <FileUpload targetFolderId={currentFolderId} />}

      {isSearching && (
        <div className="vd-search-banner">
          <span>
            Showing <strong>{visibleItems.length}</strong> result
            {visibleItems.length === 1 ? '' : 's'} for &ldquo;{searchQuery.trim()}&rdquo;
          </span>
          <Button variant="ghost" size="sm" onClick={() => setSearchQuery('')}>
            Clear Search
          </Button>
        </div>
      )}

      {visibleItems.length === 0 ? (
        isSearching ? (
          <EmptyState
            icon="search"
            title="No matching files or folders"
            subtitle={`Nothing in your active vault matched "${searchQuery.trim()}".`}
            actionLabel="Clear Search"
            actionIcon="x"
            onAction={() => setSearchQuery('')}
          />
        ) : (
          <EmptyState
            icon="folder"
            title="This folder is empty"
            subtitle="Create a subfolder or upload files using drag-and-drop to get started."
            actionLabel="Upload Files"
            actionIcon="upload"
            onAction={() => setShowUpload(true)}
          />
        )
      ) : viewMode === 'list' ? (
        <FileList
          items={visibleItems}
          onRename={setRenameTarget}
          onMove={setMoveTarget}
          onDelete={setDeleteTarget}
        />
      ) : (
        <FileGrid
          items={visibleItems}
          onRename={setRenameTarget}
          onMove={setMoveTarget}
          onDelete={setDeleteTarget}
        />
      )}

      <InputModal
        isOpen={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        onSubmit={(name) => createFolder(name, currentFolderId)}
        title="Create New Folder"
        label="Folder name"
        placeholder="e.g. Project Assets"
        submitLabel="Create Folder"
      />

      <InputModal
        isOpen={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        onSubmit={(name) => renameTarget && renameItem(renameTarget.id, name)}
        title={`Rename ${renameTarget?.type === 'folder' ? 'Folder' : 'File'}`}
        label="New name"
        initialValue={renameTarget?.name || ''}
        submitLabel="Save Name"
        selectBaseName={renameTarget?.type === 'file'}
      />

      <MoveModal
        isOpen={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        item={moveTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && softDelete(deleteTarget.id)}
        title="Move to Trash"
        message={`Move "${deleteTarget?.name}" to Trash? You can restore it anytime from the Trash view.`}
        confirmLabel="Move to Trash"
        variant="danger"
      />
    </>
  );
}

export default MyFiles;
