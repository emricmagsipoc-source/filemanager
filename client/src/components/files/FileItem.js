import React from 'react';
import { useFiles } from '../../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES } from '../../utils/constants';
import { getFileExtension } from '../../utils/fileHelpers';
import { formatBytes, formatRelativeTime } from '../../utils/formatters';
import Icon from '../common/Icon';

export function FileItem({
  item,
  mode = 'grid',
  onRename,
  onMove,
  onDelete,
}) {
  const { openFolder, setPreviewItem, openInEditor, toggleStar, downloadItem } = useFiles();
  const isFolder = item.type === 'folder';
  const catMeta =
    CATEGORY_META[item.category || (isFolder ? FILE_CATEGORIES.FOLDER : FILE_CATEGORIES.OTHER)] ||
    CATEGORY_META[FILE_CATEGORIES.OTHER];

  const handleOpen = () => {
    if (isFolder) {
      openFolder(item.id);
    } else {
      setPreviewItem(item);
    }
  };

  const extLabel = isFolder ? 'Folder' : (getFileExtension(item.name) || 'file').toUpperCase();
  const sizeLabel = isFolder ? '—' : formatBytes(item.size);
  const modifiedLabel = formatRelativeTime(item.updatedAt);

  if (mode === 'list') {
    return (
      <tr className="vd-file-row">
        <td>
          <button
            type="button"
            className="vd-file-row__name-btn"
            onClick={handleOpen}
            title={item.name}
          >
            <span
              className="vd-file-badge vd-file-badge--sm"
              style={{ backgroundColor: catMeta.soft, color: catMeta.color }}
            >
              <Icon name={catMeta.icon} size={16} filled={isFolder} />
            </span>
            <span className="vd-file-row__title truncate" style={{ maxWidth: 280 }}>
              {item.name}
            </span>
          </button>
        </td>
        <td className="vd-file-row__meta">{modifiedLabel}</td>
        <td className="vd-file-row__meta">{sizeLabel}</td>
        <td className="vd-file-row__meta">{extLabel}</td>
        <td>
          <div className="vd-file-row__actions">
            <button
              type="button"
              className={`vd-star-btn ${item.starred ? 'vd-star-btn--active' : ''}`}
              onClick={() => toggleStar(item.id)}
              aria-label={item.starred ? `Unstar ${item.name}` : `Star ${item.name}`}
              title={item.starred ? 'Remove from Starred' : 'Add to Starred'}
            >
              <Icon name="star" size={15} filled={item.starred} />
            </button>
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
              className="vd-action-icon"
              onClick={() => onRename(item)}
              aria-label={`Rename ${item.name}`}
              title="Rename"
            >
              <Icon name="edit" size={15} />
            </button>
            <button
              type="button"
              className="vd-action-icon"
              onClick={() => onMove(item)}
              aria-label={`Move ${item.name}`}
              title="Move"
            >
              <Icon name="move" size={15} />
            </button>
            <button
              type="button"
              className="vd-action-icon vd-action-icon--danger"
              onClick={() => onDelete(item)}
              aria-label={`Move ${item.name} to Trash`}
              title="Move to Trash"
            >
              <Icon name="trash" size={15} />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <article className="vd-file-card">
      <div className="vd-file-card__top">
        <button
          type="button"
          className="vd-file-badge"
          style={{ backgroundColor: catMeta.soft, color: catMeta.color }}
          onClick={handleOpen}
          aria-label={isFolder ? `Open folder ${item.name}` : `Preview ${item.name}`}
        >
          <Icon name={catMeta.icon} size={20} filled={isFolder} />
        </button>

        <button
          type="button"
          className={`vd-star-btn ${item.starred ? 'vd-star-btn--active' : ''}`}
          onClick={() => toggleStar(item.id)}
          aria-label={item.starred ? `Unstar ${item.name}` : `Star ${item.name}`}
          title={item.starred ? 'Remove from Starred' : 'Add to Starred'}
        >
          <Icon name="star" size={16} filled={item.starred} />
        </button>
      </div>

      <button
        type="button"
        className="vd-file-card__body"
        onClick={handleOpen}
        title={item.name}
      >
        <span className="vd-file-card__name truncate">{item.name}</span>
        <span className="vd-file-card__meta">
          <span>{isFolder ? 'Folder' : sizeLabel}</span>
          <span>{modifiedLabel}</span>
        </span>
      </button>

      <div className="vd-file-card__actions">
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
          className="vd-action-icon"
          onClick={() => onRename(item)}
          aria-label={`Rename ${item.name}`}
          title="Rename"
        >
          <Icon name="edit" size={15} />
        </button>
        <button
          type="button"
          className="vd-action-icon"
          onClick={() => onMove(item)}
          aria-label={`Move ${item.name}`}
          title="Move"
        >
          <Icon name="move" size={15} />
        </button>
        <button
          type="button"
          className="vd-action-icon vd-action-icon--danger"
          onClick={() => onDelete(item)}
          aria-label={`Move ${item.name} to Trash`}
          title="Move to Trash"
        >
          <Icon name="trash" size={15} />
        </button>
      </div>
    </article>
  );
}

export default FileItem;
