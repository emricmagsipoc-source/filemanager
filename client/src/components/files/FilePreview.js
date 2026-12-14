import React, { useEffect, useRef, useState } from 'react';
import { useFiles } from '../../hooks/useFiles';
import { CATEGORY_META, FILE_CATEGORIES } from '../../utils/constants';
import { formatBytes, formatDate } from '../../utils/formatters';
import Button from '../common/Button';
import Icon from '../common/Icon';
import { Spinner } from '../common/LoadingOverlay';
import Modal from '../common/Modal';

export function FilePreview() {
  const {
    previewItem,
    setPreviewItem,
    openInEditor,
    downloadItem,
    resyncFileBinary,
    softDelete,
    toggleStar,
    resolveItemBlob,
  } = useFiles();
  const [objectUrl, setObjectUrl] = useState(null);
  const [textContent, setTextContent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncingBinary, setSyncingBinary] = useState(false);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(100);
  const [reloadTick, setReloadTick] = useState(0);
  const resyncInputRef = useRef(null);

  const previewId = previewItem?.id;
  const previewCategory = previewItem?.category;
  const previewItemRef = useRef(previewItem);
  previewItemRef.current = previewItem;

  useEffect(() => {
    setZoom(100);
  }, [previewId]);

  useEffect(() => {
    let active = true;
    let createdUrl = null;

    setObjectUrl(null);
    setTextContent(null);
    setError('');

    if (!previewId) {
      setLoading(false);
      return undefined;
    }

    const loadPreview = async () => {
      setLoading(true);
      try {
        const blob = await resolveItemBlob(previewItemRef.current);
        if (!active) return;

        if (!blob) {
          setError(
            'This file\'s binary data is not available on this device. Attach the file below to preview and download it, or remove this entry and upload it again.'
          );
          setLoading(false);
          return;
        }

        const cat = previewCategory || FILE_CATEGORIES.OTHER;
        if (cat === FILE_CATEGORIES.CODE) {
          const text =
            typeof blob.text === 'function'
              ? await blob.text()
              : await new Response(blob).text();
          if (active) setTextContent(text);
        } else if (
          [
            FILE_CATEGORIES.IMAGE,
            FILE_CATEGORIES.VIDEO,
            FILE_CATEGORIES.AUDIO,
            FILE_CATEGORIES.PDF,
          ].includes(cat)
        ) {
          createdUrl = URL.createObjectURL(blob);
          if (active) {
            setObjectUrl(createdUrl);
          } else {
            URL.revokeObjectURL(createdUrl);
          }
        }
      } catch {
        if (active) setError('Unable to load preview for this file.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPreview();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [previewId, previewCategory, resolveItemBlob, reloadTick]);

  const handleResyncPickedFile = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked || !previewItem?.id || !resyncFileBinary) return;
    setSyncingBinary(true);
    try {
      const updated = await resyncFileBinary(previewItem.id, picked);
      if (updated) {
        setError('');
        setReloadTick((t) => t + 1);
      }
    } finally {
      setSyncingBinary(false);
    }
  };

  if (!previewItem) return null;

  const cat = previewItem.category || FILE_CATEGORIES.OTHER;
  const catMeta = CATEGORY_META[cat] || CATEGORY_META[FILE_CATEGORIES.OTHER];

  const renderStage = () => {
    if (loading) {
      return (
        <div className="vd-preview__fallback">
          <Spinner size="lg" />
          <p style={{ color: 'var(--text-secondary)' }}>Loading preview…</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="vd-preview__fallback">
          <Icon name="alert" size={28} />
          <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, maxWidth: 420 }}>
            {error}
          </p>
          {typeof resyncFileBinary === 'function' && (
            <div className="flex items-center gap-2" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
              <input
                ref={resyncInputRef}
                type="file"
                hidden
                onChange={handleResyncPickedFile}
              />
              <Button
                variant="primary"
                size="md"
                icon="upload"
                loading={syncingBinary}
                onClick={() => resyncInputRef.current?.click()}
              >
                {syncingBinary ? 'Syncing file…' : 'Sync File from This Device'}
              </Button>
              {typeof softDelete === 'function' && previewItem?.id && (
                <Button
                  variant="danger"
                  size="md"
                  icon="trash"
                  onClick={() => {
                    softDelete(previewItem.id);
                    setPreviewItem(null);
                  }}
                >
                  Remove Unsynced Entry
                </Button>
              )}
              {previewItem.downloadUrl && (
                <Button
                  variant="secondary"
                  size="md"
                  icon="download"
                  onClick={() => downloadItem(previewItem.id)}
                >
                  Download
                </Button>
              )}
            </div>
          )}
        </div>
      );
    }

    if (cat === FILE_CATEGORIES.IMAGE && objectUrl) {
      return (
        <img
          src={objectUrl}
          alt={previewItem.name}
          className="vd-preview__image"
        />
      );
    }

    if (cat === FILE_CATEGORIES.VIDEO && objectUrl) {
      return (
        <video src={objectUrl} controls className="vd-preview__video">
          Your browser does not support video playback.
        </video>
      );
    }

    if (cat === FILE_CATEGORIES.AUDIO && objectUrl) {
      return (
        <div className="vd-preview__audio-wrap">
          <div
            className="vd-file-badge"
            style={{
              width: 56,
              height: 56,
              backgroundColor: catMeta.soft,
              color: catMeta.color,
            }}
          >
            <Icon name="audio" size={26} />
          </div>
          <audio src={objectUrl} controls style={{ width: '100%', maxWidth: 420 }}>
            Your browser does not support audio playback.
          </audio>
        </div>
      );
    }

    if (cat === FILE_CATEGORIES.PDF && objectUrl) {
      return (
        <iframe
          src={objectUrl}
          title={previewItem.name}
          className="vd-preview__pdf"
        />
      );
    }

    if (cat === FILE_CATEGORIES.CODE && textContent !== null) {
      return <pre className="vd-preview__code">{textContent}</pre>;
    }

    return (
      <div className="vd-preview__fallback">
        <div
          className="vd-file-badge"
          style={{
            width: 56,
            height: 56,
            backgroundColor: catMeta.soft,
            color: catMeta.color,
          }}
        >
          <Icon name={catMeta.icon} size={26} />
        </div>
        <h3 style={{ fontSize: 15, fontWeight: 700 }}>{previewItem.name}</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          {cat === FILE_CATEGORIES.ARCHIVE
            ? 'ZIP and archive files are stored safely in your vault. Download the archive to open or extract it on your device.'
            : 'Inline preview is not available for this file format. Download the file to open it locally.'}
        </p>
        <Button
          variant="primary"
          size="md"
          icon="download"
          onClick={() => downloadItem(previewItem.id)}
        >
          Download File
        </Button>
      </div>
    );
  };

  return (
    <Modal
      isOpen={Boolean(previewItem)}
      onClose={() => setPreviewItem(null)}
      title={previewItem.name}
      size="lg"
      headerExtra={
        <div className="flex items-center gap-2">
          {(cat === FILE_CATEGORIES.IMAGE || cat === FILE_CATEGORIES.CODE) && (
            <div className="vd-zoom-group" role="group" aria-label="Preview zoom controls">
              <button
                type="button"
                className="vd-zoom-btn"
                onClick={() => setZoom((z) => Math.max(50, z - 10))}
                disabled={zoom <= 50}
                aria-label="Zoom out preview"
                title="Zoom out (-10%)"
              >
                −
              </button>
              <button
                type="button"
                className="vd-zoom-reset"
                onClick={() => setZoom(100)}
                aria-label={`Reset preview zoom, currently ${zoom}%`}
                title="Reset zoom"
              >
                {zoom}%
              </button>
              <button
                type="button"
                className="vd-zoom-btn"
                onClick={() => setZoom((z) => Math.min(200, z + 10))}
                disabled={zoom >= 200}
                aria-label="Zoom in preview"
                title="Zoom in (+10%)"
              >
                +
              </button>
            </div>
          )}
          <button
            type="button"
            className={`vd-star-btn ${previewItem.starred ? 'vd-star-btn--active' : ''}`}
            onClick={() => toggleStar(previewItem.id)}
            aria-label={previewItem.starred ? 'Unstar file' : 'Star file'}
          >
            <Icon name="star" size={17} filled={previewItem.starred} />
          </button>
        </div>
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => setPreviewItem(null)}>
            Close
          </Button>
          <Button
            variant="secondary"
            icon="file-text"
            onClick={() => openInEditor(previewItem)}
          >
            View &amp; Edit
          </Button>
          <Button
            variant="primary"
            icon="download"
            onClick={() => downloadItem(previewItem.id)}
          >
            Download
          </Button>
        </>
      }
    >
      <div className="vd-preview__stage" style={{ '--preview-zoom': zoom / 100 }}>
        {renderStage()}
      </div>

      <div className="vd-preview__meta-bar">
        <span>
          <strong>Type:</strong> {catMeta.label} ({previewItem.mimeType || 'unknown'})
        </span>
        <span className="mono">
          <strong>Size:</strong> {formatBytes(previewItem.size)}
        </span>
        <span>
          <strong>Modified:</strong> {formatDate(previewItem.updatedAt)}
        </span>
      </div>
    </Modal>
  );
}

export default FilePreview;
