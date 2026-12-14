const { env } = require('../config/env');

function validateUploadRequest(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const size = Number(body.size);

  if (!name) {
    errors.push({ field: 'name', message: 'File name is required.' });
  } else if (name.length > 255) {
    errors.push({ field: 'name', message: 'File name cannot exceed 255 characters.' });
  } else if (/[<>:"/\\|?*\x00-\x1f]/.test(name)) {
    errors.push({ field: 'name', message: 'File name contains invalid characters.' });
  }

  if (!Number.isFinite(size) || size < 0) {
    errors.push({ field: 'size', message: 'Valid file size in bytes is required.' });
  } else if (env.maxFileSize && size > env.maxFileSize) {
    errors.push({
      field: 'size',
      message: `File exceeds maximum allowed size of ${Math.round(env.maxFileSize / (1024 * 1024))} MB.`,
    });
  }

  return errors;
}

function validateRenameFile(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (!name) {
    errors.push({ field: 'name', message: 'File name is required.' });
  } else if (name.length > 255) {
    errors.push({ field: 'name', message: 'File name cannot exceed 255 characters.' });
  } else if (/[<>:"/\\|?*\x00-\x1f]/.test(name)) {
    errors.push({ field: 'name', message: 'File name contains invalid characters.' });
  }

  return errors;
}

function validateMoveFile(body = {}) {
  const errors = [];
  if (
    body.folderId !== null &&
    body.folderId !== undefined &&
    typeof body.folderId !== 'string'
  ) {
    errors.push({ field: 'folderId', message: 'folderId must be a string or null.' });
  }
  return errors;
}

function validateStarFile(body = {}) {
  const errors = [];
  if (body.starred !== undefined && typeof body.starred !== 'boolean') {
    errors.push({ field: 'starred', message: 'starred must be a boolean value.' });
  }
  return errors;
}

module.exports = {
  validateUploadRequest,
  validateRenameFile,
  validateMoveFile,
  validateStarFile,
};
