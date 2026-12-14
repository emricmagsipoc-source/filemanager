import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFiles } from '../hooks/useFiles';
import { FILE_CATEGORIES, PAGES } from '../utils/constants';
import {
  getFileExtension,
  isEditableDocument,
  triggerDownload,
} from '../utils/fileHelpers';
import { formatBytes } from '../utils/formatters';
import {
  extractSafeTextFromHtml,
  sanitizeFilename,
  sanitizeRichHtml,
} from '../utils/security';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import { Spinner } from '../components/common/LoadingOverlay';
import './DocStudio.css';

const DEFAULT_STUDIO_HTML = `<h1>Untitled Document</h1>
<p>Start typing in <strong>Doc Studio</strong> — your distraction-free document workspace. Format headings, lists, quotes, and callouts, then save directly into your vault.</p>
<h2>Key Highlights</h2>
<ul>
  <li>Edit rich documents or plain Markdown/code files stored in IndexedDB.</li>
  <li>Export cleanly as HTML, Markdown, or Print-ready PDF anytime.</li>
</ul>`;

function stripHtmlToText(html = '') {
  return extractSafeTextFromHtml(html);
}

function escapeHtml(raw = '') {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function textToRichHtml(raw = '') {
  const lines = String(raw).split(/\r?\n/);
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '<p><br /></p>';
      if (trimmed.startsWith('### ')) return `<h3>${escapeHtml(trimmed.slice(4))}</h3>`;
      if (trimmed.startsWith('## ')) return `<h2>${escapeHtml(trimmed.slice(3))}</h2>`;
      if (trimmed.startsWith('# ')) return `<h1>${escapeHtml(trimmed.slice(2))}</h1>`;
      if (trimmed.startsWith('> ')) return `<blockquote>${escapeHtml(trimmed.slice(2))}</blockquote>`;
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return `<p>&bull; ${escapeHtml(trimmed.slice(2))}</p>`;
      }
      return `<p>${escapeHtml(line)}</p>`;
    })
    .join('');
}

export function DocStudio() {
  const {
    activeItems,
    editingItem,
    openInEditor,
    saveDocumentContent,
    resolveItemBlob,
    setCurrentPage,
    addToast,
  } = useFiles();

  const editorRef = useRef(null);

  const [docId, setDocId] = useState(() => editingItem?.id || null);
  const [docTitle, setDocTitle] = useState(
    () => editingItem?.name || 'Untitled-Document.html'
  );
  const [editorMode, setEditorMode] = useState(() => {
    if (!editingItem) return 'rich';
    const ext = getFileExtension(editingItem.name);
    return ext === 'html' || ext === 'htm' || editingItem.mimeType === 'text/html'
      ? 'rich'
      : 'source';
  });
  const [richHtml, setRichHtml] = useState(() => (editingItem ? '' : DEFAULT_STUDIO_HTML));
  const [sourceText, setSourceText] = useState(() => (editingItem ? '' : DEFAULT_STUDIO_HTML));
  const [blockType, setBlockType] = useState('P');
  const [isDirty, setIsDirty] = useState(false);
  const [loadingFile, setLoadingFile] = useState(() => Boolean(editingItem));
  const [mediaPreview, setMediaPreview] = useState(null);
  const [zoom, setZoom] = useState(100);

  const handleZoomOut = () => setZoom((z) => Math.max(50, z - 10));
  const handleZoomIn = () => setZoom((z) => Math.min(200, z + 10));
  const handleZoomReset = () => setZoom(100);

  const editableVaultFiles = useMemo(
    () => activeItems.filter((item) => item.type === 'file' && isEditableDocument(item)),
    [activeItems]
  );

  // Hydrate editor whenever editingItem changes
  useEffect(() => {
    let active = true;
    let objectUrl = null;

    setMediaPreview(null);
    setIsDirty(false);

    if (!editingItem) {
      setDocId(null);
      setDocTitle('Untitled-Document.html');
      setEditorMode('rich');
      setRichHtml(DEFAULT_STUDIO_HTML);
      setSourceText(DEFAULT_STUDIO_HTML);
      setLoadingFile(false);
      return undefined;
    }

    const loadItem = async () => {
      setLoadingFile(true);
      try {
        const blob = await resolveItemBlob(editingItem);
        if (!active) return;

        if (!isEditableDocument(editingItem)) {
          // Non-text media item: embed media preview banner + create companion notes doc
          if (blob) {
            objectUrl = URL.createObjectURL(blob);
            setMediaPreview({
              url: objectUrl,
              name: editingItem.name,
              category: editingItem.category,
              mimeType: editingItem.mimeType,
            });
          }

          const baseName = editingItem.name.replace(/\.[^.]+$/, '') || editingItem.name;
          const companionTitle = `${baseName}-notes.html`;
          const companionHtml = `<h1>Notes: ${escapeHtml(editingItem.name)}</h1><p>Write annotations, captions, or review feedback for <strong>${escapeHtml(editingItem.name)}</strong> (${formatBytes(editingItem.size)}).</p><p><br /></p>`;
          setDocId(null);
          setDocTitle(companionTitle);
          setEditorMode('rich');
          setRichHtml(companionHtml);
          setSourceText(companionHtml);
          return;
        }

        const rawText = blob
          ? typeof blob.text === 'function'
            ? await blob.text()
            : await new Response(blob).text()
          : '';
        if (!active) return;

        const ext = getFileExtension(editingItem.name);
        const isHtmlDoc = ext === 'html' || ext === 'htm' || editingItem.mimeType === 'text/html';

        setDocId(editingItem.id);
        setDocTitle(editingItem.name);

        if (isHtmlDoc) {
          const safeHtml = sanitizeRichHtml(rawText || '<p></p>') || '<p></p>';
          setEditorMode('rich');
          setRichHtml(safeHtml);
          setSourceText(safeHtml);
        } else {
          setEditorMode('source');
          setSourceText(rawText);
          setRichHtml(textToRichHtml(rawText));
        }
      } catch {
        if (active) addToast('Unable to load file into Doc Studio.', 'error');
      } finally {
        if (active) setLoadingFile(false);
      }
    };

    loadItem();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [editingItem, resolveItemBlob, addToast]);

  // Sync contentEditable DOM when switching to rich mode or loading a new document
  useEffect(() => {
    if (editorMode === 'rich' && editorRef.current) {
      const safeHtml = sanitizeRichHtml(richHtml);
      if (editorRef.current.innerHTML !== safeHtml) {
        editorRef.current.innerHTML = safeHtml;
      }
    }
  }, [editorMode, richHtml]);

  const activeTextForStats = useMemo(() => {
    return editorMode === 'rich' ? stripHtmlToText(richHtml) : sourceText.trim();
  }, [editorMode, richHtml, sourceText]);

  const stats = useMemo(() => {
    const words = activeTextForStats ? activeTextForStats.split(/\s+/).filter(Boolean).length : 0;
    const chars = activeTextForStats.length;
    const readMinutes = Math.max(1, Math.ceil(words / 200));
    const byteSize = new Blob([editorMode === 'rich' ? richHtml : sourceText]).size;
    return { words, chars, readMinutes, byteSize };
  }, [activeTextForStats, editorMode, richHtml, sourceText]);

  const execFormat = (command, value = null) => {
    if (editorMode !== 'rich' || !editorRef.current) return;
    editorRef.current.focus();
    if (typeof document.execCommand === 'function') {
      document.execCommand(command, false, value);
    }
    setRichHtml(editorRef.current.innerHTML);
    setSourceText(editorRef.current.innerHTML);
    setIsDirty(true);
  };

  const handleHeadingChange = (tag) => {
    setBlockType(tag);
    execFormat('formatBlock', tag === 'BLOCKQUOTE' ? 'BLOCKQUOTE' : `<${tag}>`);
  };

  const handleInsertBlock = (snippet) => {
    if (editorMode === 'rich' && editorRef.current) {
      editorRef.current.focus();
      if (typeof document.execCommand === 'function') {
        document.execCommand('insertHTML', false, snippet);
      } else {
        editorRef.current.innerHTML += snippet;
      }
      const next = editorRef.current.innerHTML;
      setRichHtml(next);
      setSourceText(next);
      setIsDirty(true);
    } else {
      const next = `${sourceText}\n${stripHtmlToText(snippet)}\n`;
      setSourceText(next);
      setIsDirty(true);
    }
  };

  const handleRichInput = () => {
    if (!editorRef.current) return;
    const html = sanitizeRichHtml(editorRef.current.innerHTML);
    setRichHtml(html);
    setSourceText(html);
    setIsDirty(true);
  };

  const handleSourceChange = (event) => {
    const val = event.target.value;
    setSourceText(val);
    setRichHtml(
      getFileExtension(docTitle) === 'html' || getFileExtension(docTitle) === 'htm'
        ? sanitizeRichHtml(val)
        : textToRichHtml(val)
    );
    setIsDirty(true);
  };

  const handleSave = async () => {
    const safeTitle = sanitizeFilename(docTitle, 'Untitled-Document.html');
    const ext = getFileExtension(safeTitle);
    const isHtmlDoc = ext === 'html' || ext === 'htm';
    const contentToSave =
      editorMode === 'rich' && isHtmlDoc ? sanitizeRichHtml(richHtml) : sourceText;
    const mimeType = isHtmlDoc
      ? 'text/html'
      : ext === 'md'
      ? 'text/markdown'
      : ext === 'json'
      ? 'application/json'
      : 'text/plain';

    const saved = await saveDocumentContent({
      id: docId,
      name: safeTitle,
      content: contentToSave,
      mimeType,
    });

    if (saved) {
      setDocId(saved.id);
      setDocTitle(saved.name);
      setIsDirty(false);
    }
  };

  const handleExport = () => {
    const ext = getFileExtension(docTitle);
    const isHtmlDoc = ext === 'html' || ext === 'htm';
    const contentToExport = editorMode === 'rich' && isHtmlDoc ? richHtml : sourceText;
    const blob = new Blob([contentToExport], {
      type: isHtmlDoc ? 'text/html' : 'text/plain',
    });
    triggerDownload(blob, docTitle || 'document.html');
    addToast(`Exported "${docTitle}".`, 'success');
  };

  return (
    <div className="vd-studio">
      {/* Studio Top Bar */}
      <div className="card vd-studio__topbar">
        <div className="vd-studio__left">
          <Button
            variant="ghost"
            size="sm"
            icon="folder"
            onClick={() => setCurrentPage(PAGES.FILES)}
          >
            My Files
          </Button>

          <input
            type="text"
            className="vd-studio__title-input"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setIsDirty(true);
            }}
            aria-label="Document title"
            placeholder="Document name (e.g. Report.html)"
          />

          <span
            className={`vd-studio__status ${isDirty ? 'vd-studio__status--dirty' : ''}`}
          >
            <span className="vd-studio__status-dot" />
            {isDirty ? 'Unsaved edits' : docId ? 'Saved in Vault' : 'New Draft'}
          </span>
        </div>

        <div className="vd-studio__right">
          {editableVaultFiles.length > 0 && (
            <select
              className="vd-studio__file-select"
              aria-label="Open vault document"
              value={docId || ''}
              onChange={(e) => {
                const chosen = editableVaultFiles.find((f) => f.id === e.target.value);
                if (chosen) openInEditor(chosen);
              }}
            >
              <option value="" disabled>
                Switch Vault File…
              </option>
              {editableVaultFiles.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.name}
                </option>
              ))}
            </select>
          )}

          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onClick={() => openInEditor(null)}
          >
            New Doc
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon="printer"
            onClick={() => window.print()}
          >
            Print
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon="download"
            onClick={handleExport}
          >
            Export
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon="save"
            onClick={handleSave}
          >
            Save to Vault
          </Button>
        </div>
      </div>

      {/* Word-Style Studio Formatting Ribbon */}
      <div className="vd-studio__ribbon" role="toolbar" aria-label="Document formatting toolbar">
        <div className="vd-ribbon__group">
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('undo')}
            title="Undo"
            aria-label="Undo"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="undo" size={15} />
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('redo')}
            title="Redo"
            aria-label="Redo"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="redo" size={15} />
          </button>
        </div>

        <div className="vd-ribbon__group">
          <select
            className="vd-ribbon__select"
            aria-label="Text style"
            value={blockType}
            onChange={(e) => handleHeadingChange(e.target.value)}
            disabled={editorMode !== 'rich'}
          >
            <option value="P">Normal Text</option>
            <option value="H1">Heading 1</option>
            <option value="H2">Heading 2</option>
            <option value="H3">Heading 3</option>
            <option value="BLOCKQUOTE">Quote Block</option>
          </select>
        </div>

        <div className="vd-ribbon__group">
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('bold')}
            title="Bold"
            aria-label="Bold"
            disabled={editorMode !== 'rich'}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('italic')}
            title="Italic"
            aria-label="Italic"
            disabled={editorMode !== 'rich'}
          >
            <em>I</em>
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('underline')}
            title="Underline"
            aria-label="Underline"
            disabled={editorMode !== 'rich'}
          >
            <span style={{ textDecoration: 'underline' }}>U</span>
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('strikeThrough')}
            title="Strikethrough"
            aria-label="Strikethrough"
            disabled={editorMode !== 'rich'}
          >
            <span style={{ textDecoration: 'line-through' }}>S</span>
          </button>
        </div>

        <div className="vd-ribbon__group">
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('insertUnorderedList')}
            title="Bullet List"
            aria-label="Bullet list"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="list-bullet" size={15} />
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('insertOrderedList')}
            title="Numbered List"
            aria-label="Numbered list"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="list-ordered" size={15} />
          </button>
        </div>

        <div className="vd-ribbon__group">
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('justifyLeft')}
            title="Align Left"
            aria-label="Align left"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="align-left" size={15} />
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('justifyCenter')}
            title="Align Center"
            aria-label="Align center"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="align-center" size={15} />
          </button>
          <button
            type="button"
            className="vd-ribbon__btn"
            onClick={() => execFormat('justifyRight')}
            title="Align Right"
            aria-label="Align right"
            disabled={editorMode !== 'rich'}
          >
            <Icon name="align-right" size={15} />
          </button>
        </div>

        <div className="vd-ribbon__group">
          <button
            type="button"
            className="vd-ribbon__pill"
            onClick={() =>
              handleInsertBlock(
                '<div class="vd-studio__callout"><strong>Studio Note:</strong> Add key takeaways or instructions here.</div><p><br /></p>'
              )
            }
          >
            + Callout
          </button>
          <button
            type="button"
            className="vd-ribbon__pill"
            onClick={() => handleInsertBlock('<hr /><p><br /></p>')}
          >
            + Divider
          </button>
        </div>

        <div className="vd-ribbon__group">
          <button
            type="button"
            className={`vd-ribbon__btn ${editorMode === 'rich' ? 'vd-ribbon__btn--active' : ''}`}
            onClick={() => setEditorMode('rich')}
          >
            Studio
          </button>
          <button
            type="button"
            className={`vd-ribbon__btn ${editorMode === 'source' ? 'vd-ribbon__btn--active' : ''}`}
            onClick={() => setEditorMode('source')}
          >
            Source
          </button>
        </div>
      </div>

      {/* Elevated Studio Paper Sheet */}
      <div className="vd-studio__workspace">
        <div
          className="vd-studio__sheet"
          style={{ '--studio-zoom': zoom / 100 }}
        >
          {mediaPreview && (
            <div className="vd-studio__media-banner">
              <div className="flex items-center justify-between">
                <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                  Attached File: {mediaPreview.name}
                </span>
                <span className="badge">{mediaPreview.category}</span>
              </div>
              {mediaPreview.category === FILE_CATEGORIES.IMAGE && (
                <img src={mediaPreview.url} alt={mediaPreview.name} />
              )}
              {mediaPreview.category === FILE_CATEGORIES.VIDEO && (
                <video src={mediaPreview.url} controls />
              )}
              {mediaPreview.category === FILE_CATEGORIES.AUDIO && (
                <audio src={mediaPreview.url} controls />
              )}
            </div>
          )}

          {loadingFile ? (
            <div className="flex-col items-center gap-3" style={{ padding: '60px 0' }}>
              <Spinner size="lg" />
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                Loading document into Doc Studio…
              </p>
            </div>
          ) : editorMode === 'rich' ? (
            <div
              ref={editorRef}
              className="vd-studio__editor"
              contentEditable
              suppressContentEditableWarning
              onInput={handleRichInput}
              role="textbox"
              aria-multiline="true"
              aria-label="Document editor canvas"
              data-placeholder="Start writing your document…"
            />
          ) : (
            <textarea
              className="vd-studio__source"
              value={sourceText}
              onChange={handleSourceChange}
              aria-label="Document source editor"
              placeholder="Write Markdown, text, JSON, or HTML source…"
            />
          )}
        </div>

        {/* Live Document Analytics & Zoom Bar */}
        <div className="card vd-studio__footer">
          <div className="vd-studio__metrics">
            <span>{stats.words} words</span>
            <span>{stats.chars} chars</span>
            <span>~{stats.readMinutes} min read</span>
            <span>Size: {formatBytes(stats.byteSize)}</span>
          </div>

          <div className="vd-zoom-group" role="group" aria-label="Document zoom controls">
            <button
              type="button"
              className="vd-zoom-btn"
              onClick={handleZoomOut}
              disabled={zoom <= 50}
              aria-label="Zoom out"
              title="Zoom out (-10%)"
            >
              −
            </button>
            <button
              type="button"
              className="vd-zoom-reset"
              onClick={handleZoomReset}
              aria-label={`Reset zoom, currently ${zoom}%`}
              title="Reset zoom to 100%"
            >
              {zoom}%
            </button>
            <button
              type="button"
              className="vd-zoom-btn"
              onClick={handleZoomIn}
              disabled={zoom >= 200}
              aria-label="Zoom in"
              title="Zoom in (+10%)"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DocStudio;
