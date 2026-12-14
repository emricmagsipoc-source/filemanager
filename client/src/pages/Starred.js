import React, { useMemo } from 'react';
import { useFiles } from '../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES, PAGES } from '../utils/constants';
import { formatBytes, formatRelativeTime } from '../utils/formatters';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import Icon from '../components/common/Icon';
import './Pages.css';

export function Starred() {
  const {
    starredItems,
    sortItems,
    openFolder,
    setPreviewItem,
    openInEditor,
    toggleStar,
    downloadItem,
    setCurrentPage,
  } = useFiles();

  const sortedStarred = useMemo(() => sortItems(starredItems), [starredItems, sortItems]);

  return (
    <>
      <div className="vd-page-head">
        <div>
          <h2 className="vd-page-head__title">Starred</h2>
          <p className="vd-page-head__sub">
            Quick access to pinned files and folders across your vault.
          </p>
        </div>
      </div>

      {sortedStarred.length === 0 ? (
        <EmptyState
          icon="star"
          title="No starred items"
          subtitle="Click the star icon on any file or folder to pin it here for rapid access."
          actionLabel="Browse My Files"
          actionIcon="folder"
          onAction={() => setCurrentPage(PAGES.FILES)}
        />
      ) : (
        <div className="card vd-list-wrap">
          <table className="vd-file-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Modified</th>
                <th>Size</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedStarred.map((item) => {
                const isFolder = item.type === 'folder';
                const meta =
                  CATEGORY_META[
                    item.category || (isFolder ? FILE_CATEGORIES.FOLDER : FILE_CATEGORIES.OTHER)
                  ] || CATEGORY_META[FILE_CATEGORIES.OTHER];

                return (
                  <tr key={item.id} className="vd-file-row">
                    <td>
                      <button
                        type="button"
                        className="vd-file-row__name-btn"
                        onClick={() =>
                          isFolder ? openFolder(item.id) : setPreviewItem(item)
                        }
                      >
                        <span
                          className="vd-file-badge vd-file-badge--sm"
                          style={{ backgroundColor: meta.soft, color: meta.color }}
                        >
                          <Icon name={meta.icon} size={16} filled={isFolder} />
                        </span>
                        <span className="vd-file-row__title truncate" style={{ maxWidth: 280 }}>
                          {item.name}
                        </span>
                      </button>
                    </td>
                    <td className="vd-file-row__meta">
                      {formatRelativeTime(item.updatedAt)}
                    </td>
                    <td className="vd-file-row__meta">
                      {isFolder ? '—' : formatBytes(item.size)}
                    </td>
                    <td>
                      <div className="vd-file-row__actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon="folder"
                          onClick={() => openFolder(item.parentId || null)}
                          title="Locate in folder"
                        >
                          Locate
                        </Button>
                        {!isFolder && (
                          <>
                            <button
                              type="button"
                              className="vd-action-icon"
                              onClick={() => openInEditor(item)}
                              aria-label={`View and edit ${item.name}`}
                              title="View & Edit in Doc Studio"
                            >
                              <Icon name="file-text" size={15} />
                            </button>
                            <button
                              type="button"
                              className="vd-action-icon"
                              onClick={() => setPreviewItem(item)}
                              aria-label={`Preview ${item.name}`}
                              title="Preview"
                            >
                              <Icon name="eye" size={15} />
                            </button>
                            <button
                              type="button"
                              className="vd-action-icon"
                              onClick={() => downloadItem(item.id)}
                              aria-label={`Download ${item.name}`}
                              title="Download"
                            >
                              <Icon name="download" size={15} />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="vd-star-btn vd-star-btn--active"
                          onClick={() => toggleStar(item.id)}
                          aria-label={`Unstar ${item.name}`}
                          title="Remove star"
                        >
                          <Icon name="star" size={15} filled />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default Starred;
