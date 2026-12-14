import React, { useState } from 'react';
import { useFiles } from '../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES } from '../utils/constants';
import { formatBytes, formatRelativeTime } from '../utils/formatters';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import Icon from '../components/common/Icon';
import './Pages.css';

export function Trash() {
  const { trashedItems, restoreItem, deletePermanently, emptyTrash } = useFiles();
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  return (
    <>
      <div className="vd-page-head">
        <div>
          <h2 className="vd-page-head__title">Trash</h2>
          <p className="vd-page-head__sub">
            Restore removed items or delete them permanently to reclaim browser storage.
          </p>
        </div>
      </div>

      {trashedItems.length > 0 && (
        <div className="vd-trash-banner">
          <div className="vd-trash-banner__text">
            <Icon name="alert" size={18} />
            <span>
              {trashedItems.length} item{trashedItems.length === 1 ? '' : 's'} in Trash.
              Permanently deleting folders also purges all nested files from IndexedDB.
            </span>
          </div>
          <Button
            variant="danger"
            size="sm"
            icon="trash"
            onClick={() => setConfirmEmpty(true)}
          >
            Empty Trash
          </Button>
        </div>
      )}

      {trashedItems.length === 0 ? (
        <EmptyState
          icon="trash"
          title="Trash is empty"
          subtitle="Items moved to Trash appear here until you restore them or permanently delete them."
        />
      ) : (
        <div className="card vd-list-wrap">
          <table className="vd-file-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Trashed</th>
                <th>Size</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {trashedItems.map((item) => {
                const isFolder = item.type === 'folder';
                const meta =
                  CATEGORY_META[
                    item.category || (isFolder ? FILE_CATEGORIES.FOLDER : FILE_CATEGORIES.OTHER)
                  ] || CATEGORY_META[FILE_CATEGORIES.OTHER];

                return (
                  <tr key={item.id} className="vd-file-row">
                    <td>
                      <div className="flex items-center gap-3">
                        <span
                          className="vd-file-badge vd-file-badge--sm"
                          style={{ backgroundColor: meta.soft, color: meta.color }}
                        >
                          <Icon name={meta.icon} size={16} filled={isFolder} />
                        </span>
                        <span className="truncate" style={{ fontWeight: 600, maxWidth: 280 }}>
                          {item.name}
                        </span>
                      </div>
                    </td>
                    <td className="vd-file-row__meta">
                      {formatRelativeTime(item.trashedAt || item.updatedAt)}
                    </td>
                    <td className="vd-file-row__meta">
                      {isFolder ? 'Folder' : formatBytes(item.size)}
                    </td>
                    <td>
                      <div className="vd-file-row__actions" style={{ gap: 6 }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon="restore"
                          onClick={() => restoreItem(item.id)}
                        >
                          Restore
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          icon="trash"
                          onClick={() => setDeleteTarget(item)}
                        >
                          Delete Forever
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

      <ConfirmDialog
        isOpen={confirmEmpty}
        onClose={() => setConfirmEmpty(false)}
        onConfirm={emptyTrash}
        title="Empty Trash"
        message={`Permanently delete all ${trashedItems.length} item(s) in Trash? This action cannot be undone.`}
        confirmLabel="Empty Trash"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deletePermanently(deleteTarget.id)}
        title="Delete Permanently"
        message={`Permanently delete "${deleteTarget?.name}"? This cannot be undone and will remove stored file data.`}
        confirmLabel="Delete Forever"
        variant="danger"
      />
    </>
  );
}

export default Trash;
