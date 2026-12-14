import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { PAGES } from '../../utils/constants';
import HelpModal from './HelpModal';
import Icon from './Icon';
import './FloatButton.css';

export function FloatButton({
  icon,
  type = 'default',
  tooltip,
  ariaLabel,
  onClick,
  style,
  ariaExpanded,
}) {
  return (
    <button
      type="button"
      className={`vd-float-btn vd-float-btn--${type}`}
      style={style}
      onClick={onClick}
      aria-label={ariaLabel || tooltip || 'Floating action'}
      aria-expanded={ariaExpanded}
    >
      {icon}
      {tooltip && (
        <span className="vd-float-btn__tooltip" role="tooltip">
          {tooltip}
        </span>
      )}
    </button>
  );
}

export function GlobalFloatActions() {
  const { isAuthenticated } = useAuth();
  const { setCurrentPage, theme, toggleTheme, uploadFiles } = useFiles();
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const popoverRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !menuOpen) return undefined;

    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const handlePointer = (e) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        !e.target.closest('.vd-float-btn--default')
      ) {
        setMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handlePointer);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handlePointer);
    };
  }, [isAuthenticated, menuOpen]);

  if (!isAuthenticated) {
    return null;
  }

  const handleQuickUpload = async (event) => {
    const { files } = event.target;
    if (files && files.length > 0) {
      await uploadFiles(files);
      setCurrentPage(PAGES.FILES);
      event.target.value = '';
    }
    setMenuOpen(false);
  };

  const handleScrollTop = () => {
    const mainEl = document.querySelector('.app-main');
    if (mainEl && typeof mainEl.scrollTo === 'function') {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setMenuOpen(false);
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="sr-only"
        onChange={handleQuickUpload}
        aria-label="Floating quick upload files"
      />

      {menuOpen && (
        <div
          ref={popoverRef}
          className="vd-float-popover"
          role="menu"
          aria-label="Quick workspace actions"
        >
          <div className="vd-float-popover__head">Quick Actions</div>
          <button
            type="button"
            className="vd-float-popover__item"
            role="menuitem"
            onClick={() => fileInputRef.current?.click()}
          >
            <Icon name="upload" size={16} />
            <span>Upload Files</span>
          </button>
          <button
            type="button"
            className="vd-float-popover__item"
            role="menuitem"
            onClick={() => {
              setCurrentPage(PAGES.FILES);
              setMenuOpen(false);
            }}
          >
            <Icon name="folder" size={16} />
            <span>Open My Files</span>
          </button>
          <button
            type="button"
            className="vd-float-popover__item"
            role="menuitem"
            onClick={() => {
              toggleTheme();
              setMenuOpen(false);
            }}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            <span>{theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>
          </button>
          <button
            type="button"
            className="vd-float-popover__item"
            role="menuitem"
            onClick={handleScrollTop}
          >
            <Icon name="arrow-up" size={16} />
            <span>Back to Top</span>
          </button>
        </div>
      )}

      <FloatButton
        icon={<Icon name="help-circle" size={20} />}
        type="primary"
        tooltip="Help & Guide"
        ariaLabel="Open help and workspace guide"
        style={{ insetInlineEnd: 24 }}
        onClick={() => {
          setMenuOpen(false);
          setHelpOpen(true);
        }}
      />

      <FloatButton
        icon={<Icon name="sparkles" size={19} />}
        type="default"
        tooltip="Quick Actions"
        ariaLabel="Toggle quick actions menu"
        ariaExpanded={menuOpen}
        style={{ insetInlineEnd: 94 }}
        onClick={() => setMenuOpen((prev) => !prev)}
      />

      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}

export default FloatButton;
