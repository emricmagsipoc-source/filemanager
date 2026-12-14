import React from 'react';
import { useFiles } from '../../hooks/useFiles';
import Icon from '../common/Icon';

export function Breadcrumbs() {
  const { breadcrumbs, currentFolderId, searchQuery, navigateBreadcrumb } = useFiles();

  if (searchQuery.trim()) {
    return (
      <nav className="vd-breadcrumbs" aria-label="Search context">
        <button
          type="button"
          className="vd-breadcrumbs__btn"
          onClick={() => navigateBreadcrumb(null)}
        >
          <Icon name="home" size={14} />
          <span>My Files</span>
        </button>
        <Icon name="chevron-right" size={14} className="vd-breadcrumbs__sep" />
        <span className="vd-breadcrumbs__btn vd-breadcrumbs__btn--current">
          Search: &ldquo;{searchQuery.trim()}&rdquo;
        </span>
      </nav>
    );
  }

  return (
    <nav className="vd-breadcrumbs" aria-label="Folder path">
      <button
        type="button"
        className={`vd-breadcrumbs__btn ${
          currentFolderId === null ? 'vd-breadcrumbs__btn--current' : ''
        }`}
        onClick={() => navigateBreadcrumb(null)}
      >
        <Icon name="home" size={14} />
        <span>My Files</span>
      </button>

      {breadcrumbs.map((folder, index) => {
        const isLast = index === breadcrumbs.length - 1;
        return (
          <React.Fragment key={folder.id}>
            <Icon name="chevron-right" size={14} className="vd-breadcrumbs__sep" />
            <button
              type="button"
              className={`vd-breadcrumbs__btn ${
                isLast ? 'vd-breadcrumbs__btn--current' : ''
              }`}
              onClick={() => navigateBreadcrumb(folder.id)}
              aria-current={isLast ? 'location' : undefined}
            >
              <span className="truncate" style={{ maxWidth: 180 }}>
                {folder.name}
              </span>
            </button>
          </React.Fragment>
        );
      })}
    </nav>
  );
}

export default Breadcrumbs;
