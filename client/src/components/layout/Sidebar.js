import React from 'react';
import fileLogo from '../../assets/filelogo.png';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { PAGES } from '../../utils/constants';
import Icon from '../common/Icon';
import StorageMeter from './StorageMeter';

const NAV_ITEMS = [
  { id: PAGES.DASHBOARD, label: 'Dashboard', icon: 'dashboard' },
  { id: PAGES.FILES, label: 'My Files', icon: 'folder' },
  { id: PAGES.STARRED, label: 'Starred', icon: 'star' },
  { id: PAGES.TRASH, label: 'Trash', icon: 'trash' },
  { id: PAGES.EDITOR, label: 'Doc Studio', icon: 'file-text' },
  { id: PAGES.SETTINGS, label: 'Settings', icon: 'settings' },
];

export function Sidebar({ isOpen, onClose }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { currentPage, setCurrentPage, trashedItems, starredItems, setSearchQuery } =
    useFiles();

  const handleSelectPage = (pageId) => {
    if (!isAuthenticated) {
      openAuthModal('login');
      onClose();
      return;
    }
    setCurrentPage(pageId);
    if (pageId !== PAGES.FILES) {
      setSearchQuery('');
    }
    onClose();
  };

  return (
    <aside
      className={`vd-sidebar ${isOpen ? 'vd-sidebar--open' : ''}`}
      aria-label="Primary navigation"
    >
      <div className="vd-sidebar__top">
        <button
          type="button"
          className="vd-brand"
          onClick={() => handleSelectPage(PAGES.DASHBOARD)}
        >
          <img src={fileLogo} alt="DocuCore logo" className="vd-brand__logo" />
          <div className="vd-brand__text">
            <span className="vd-brand__name">DocuCore</span>
            <span className="vd-brand__tag">File Manager</span>
          </div>
        </button>

        <nav className="vd-nav">
          <div className="vd-nav__section-label">Workspace</div>
          {NAV_ITEMS.map((item) => {
            const isActive = currentPage === item.id;
            const badgeCount = !isAuthenticated
              ? 0
              : item.id === PAGES.TRASH
              ? trashedItems.length
              : item.id === PAGES.STARRED
              ? starredItems.length
              : 0;

            return (
              <button
                key={item.id}
                type="button"
                className={`vd-nav__item ${isActive ? 'vd-nav__item--active' : ''}`}
                onClick={() => handleSelectPage(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="vd-nav__item-left">
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                </span>
                {badgeCount > 0 && <span className="badge">{badgeCount}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="vd-sidebar__bottom">
        <StorageMeter />
      </div>
    </aside>
  );
}

export default Sidebar;
