function validateCreateFolder(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (!name) {
    errors.push({ field: 'name', message: 'Folder name is required.' });
  } else if (name.length > 120) {
    errors.push({ field: 'name', message: 'Folder name cannot exceed 120 characters.' });
  } else if (/[<>:"/\\|?*\x00-\x1f]/.test(name)) {
    errors.push({ field: 'name', message: 'Folder name contains invalid characters.' });
  }

  if (
    body.parentId !== null &&
    body.parentId !== undefined &&
    typeof body.parentId !== 'string'
  ) {
    errors.push({ field: 'parentId', message: 'parentId must be a string or null.' });
  }

  return errors;
}

function validateRenameFolder(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (!name) {
    errors.push({ field: 'name', message: 'Folder name is required.' });
  } else if (name.length > 120) {
    errors.push({ field: 'name', message: 'Folder name cannot exceed 120 characters.' });
  } else if (/[<>:"/\\|?*\x00-\x1f]/.test(name)) {
    errors.push({ field: 'name', message: 'Folder name contains invalid characters.' });
  }

  return errors;
}

function validateMoveFolder(body = {}) {
  const errors = [];
  if (
    body.parentId !== null &&
    body.parentId !== undefined &&
    typeof body.parentId !== 'string'
  ) {
    errors.push({ field: 'parentId', message: 'parentId must be a string or null.' });
  }
  return errors;
}

module.exports = {
  validateCreateFolder,
  validateRenameFolder,
  validateMoveFolder,
};
