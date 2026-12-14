import React from 'react';
import { useFiles } from '../../hooks/useFiles';
import { SORT_OPTIONS } from '../../utils/constants';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Breadcrumbs from './Breadcrumbs';

export function FileToolbar({ onNewFolder, onToggleUpload, showUpload }) {
  const { sortBy, setSortBy, sortOrder, setSortOrder, viewMode, setViewMode, openInEditor } =
    useFiles();

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  };

  return (
    <div className="card vd-toolbar">
      <div className="vd-toolbar__left">
        <Breadcrumbs />
      </div>

      <div className="vd-toolbar__right">
        <Button variant="secondary" size="sm" icon="plus" onClick={onNewFolder}>
          New Folder
        </Button>

        <Button
          variant="secondary"
          size="sm"
          icon="file-text"
          onClick={() => openInEditor(null)}
        >
          New Doc
        </Button>

        <Button
          variant={showUpload ? 'primary' : 'secondary'}
          size="sm"
          icon="upload"
          onClick={onToggleUpload}
        >
          Upload Files
        </Button>

        <div className="vd-sort-group" aria-label="Sort options">
          <select
            className="vd-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort files by"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Sort: {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="vd-sort-dir"
            onClick={handleToggleSortOrder}
            aria-label={`Sort direction: ${sortOrder === 'asc' ? 'ascending' : 'descending'}`}
            title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
          >
            <Icon name={sortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} size={14} />
          </button>
        </div>

        <div className="vd-view-toggle" role="group" aria-label="View mode">
          <button
            type="button"
            className={`vd-view-toggle__btn ${
              viewMode === 'grid' ? 'vd-view-toggle__btn--active' : ''
            }`}
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
          >
            <Icon name="grid" size={15} />
          </button>
          <button
            type="button"
            className={`vd-view-toggle__btn ${
              viewMode === 'list' ? 'vd-view-toggle__btn--active' : ''
            }`}
            onClick={() => setViewMode('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
          >
            <Icon name="list" size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default FileToolbar;
