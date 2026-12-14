import React from 'react';
import { useFiles } from '../../hooks/useFiles';
import { PAGES } from '../../utils/constants';
import Button from './Button';
import Icon from './Icon';
import Modal from './Modal';

export function HelpModal({ isOpen, onClose }) {
  const { setCurrentPage } = useFiles();

  const goTo = (page) => {
    setCurrentPage(page);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="DocuCore Help & Quick Guide"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={() => goTo(PAGES.SETTINGS)}>
            Open Settings
          </Button>
          <Button variant="primary" onClick={() => goTo(PAGES.FILES)}>
            Go to My Files
          </Button>
        </>
      }
    >
      <div className="flex-col gap-4">
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
          DocuCore stores your file contents locally in your browser&rsquo;s IndexedDB and keeps
          folder metadata &amp; preferences in localStorage for instant offline-ready access.
        </p>

        <div className="vd-help-grid">
          <div className="vd-help-card">
            <div className="vd-help-card__title">
              <Icon name="upload" size={16} />
              <span>Upload &amp; Drag-and-Drop</span>
            </div>
            <p className="vd-help-card__desc">
              Use the Header Upload button, the dropzone in My Files, or Quick Actions to add files
              with no per-file size limit (within your storage quota).
            </p>
          </div>

          <div className="vd-help-card">
            <div className="vd-help-card__title">
              <Icon name="eye" size={16} />
              <span>Rich File Previews</span>
            </div>
            <p className="vd-help-card__desc">
              Click any image, video, audio track, PDF, or text/code file to inspect it directly in
              the preview modal.
            </p>
          </div>

          <div className="vd-help-card">
            <div className="vd-help-card__title">
              <Icon name="trash" size={16} />
              <span>Safe Trash Recovery</span>
            </div>
            <p className="vd-help-card__desc">
              Deleted files and folders move to Trash first so you can restore them anytime or empty
              Trash to reclaim space.
            </p>
          </div>

          <div className="vd-help-card">
            <div className="vd-help-card__title">
              <Icon name="keyboard" size={16} />
              <span>Keyboard &amp; Navigation</span>
            </div>
            <p className="vd-help-card__desc">
              Press <code className="mono">Esc</code> to close any modal or preview, and use the top
              search bar to filter across all folders.
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default HelpModal;
