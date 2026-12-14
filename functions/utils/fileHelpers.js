const path = require('path');

function sanitizeFilename(filename = 'untitled') {
  const base = path.basename(String(filename)).trim();
  const cleaned = base.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  return cleaned || 'untitled';
}

function generateUniqueName(desiredName, existingNames = [], isFolder = false) {
  const normalizedSet = new Set(existingNames.map((n) => String(n).toLowerCase()));
  if (!normalizedSet.has(desiredName.toLowerCase())) {
    return desiredName;
  }

  let base = desiredName;
  let ext = '';

  if (!isFolder) {
    const parsedExt = path.extname(desiredName);
    if (parsedExt && parsedExt !== desiredName) {
      ext = parsedExt;
      base = desiredName.slice(0, -parsedExt.length);
    }
  }

  let counter = 1;
  while (counter < 10000) {
    const candidate = `${base} (${counter})${ext}`;
    if (!normalizedSet.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter += 1;
  }

  return `${base}-${Date.now()}${ext}`;
}

function getFileCategory(mimeType = '', filename = '') {
  const mime = String(mimeType).toLowerCase();
  const ext = path.extname(String(filename)).toLowerCase();

  if (
    mime.startsWith('image/') ||
    ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp'].includes(ext)
  ) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['.mp4', '.webm', '.mov', '.mkv', '.avi'].includes(ext)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || ['.mp3', '.wav', '.ogg', '.flac', '.m4a'].includes(ext)) {
    return 'audio';
  }
  if (mime === 'application/pdf' || ext === '.pdf') {
    return 'pdf';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('xml') ||
    [
      '.txt',
      '.md',
      '.js',
      '.jsx',
      '.ts',
      '.tsx',
      '.css',
      '.html',
      '.htm',
      '.json',
      '.csv',
      '.py',
      '.java',
    ].includes(ext)
  ) {
    return 'code';
  }
  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    ['.zip', '.rar', '.7z', '.tar', '.gz'].includes(ext)
  ) {
    return 'archive';
  }

  return 'other';
}

module.exports = {
  sanitizeFilename,
  generateUniqueName,
  getFileCategory,
};
