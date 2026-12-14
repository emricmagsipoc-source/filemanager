import React, { useRef, useState } from 'react';
import { useFiles } from '../../hooks/useFiles';
import { MAX_FILE_SIZE } from '../../utils/constants';
import { formatBytes } from '../../utils/formatters';
import Button from '../common/Button';
import Icon from '../common/Icon';

export function FileUpload({ targetFolderId }) {
  const { uploadFiles, isUploading } = useFiles();
  const [isDragActive, setIsDragActive] = useState(false);
  const inputRef = useRef(null);

  const handleFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    await uploadFiles(fileList, targetFolderId);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
    await handleFiles(event.dataTransfer?.files);
  };

  const handleInputChange = async (event) => {
    await handleFiles(event.target.files);
    event.target.value = '';
  };

  return (
    <div
      className={`vd-dropzone ${isDragActive ? 'vd-dropzone--active' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label="File upload dropzone"
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        onChange={handleInputChange}
        aria-label="Choose files to upload"
      />

      <div className="vd-dropzone__info">
        <div className="vd-dropzone__icon">
          <Icon name="upload" size={20} />
        </div>
        <div>
          <p className="vd-dropzone__title">
            {isUploading
              ? 'Saving files to your vault…'
              : isDragActive
              ? 'Release to upload files here'
              : 'Drag and drop files here to upload'}
          </p>
          <p className="vd-dropzone__sub">
            ZIP archives and code files (JS, TS, PY, JSON, HTML, CSS &amp; more) are supported ·{' '}
            {MAX_FILE_SIZE
              ? `Max ${formatBytes(MAX_FILE_SIZE, 0)} per file`
              : 'No per-file size limit'}{' '}
            · Subject to your storage quota
          </p>
        </div>
      </div>

      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
      >
        Browse Files
      </Button>
    </div>
  );
}

export default FileUpload;
