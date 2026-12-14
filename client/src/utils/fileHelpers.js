import { FILE_CATEGORIES } from './constants';

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'ogg', 'mov', 'mkv', 'avi']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a']);
const CODE_TEXT_EXTS = new Set([
  'txt',
  'md',
  'markdown',
  'rst',
  'adoc',
  'json',
  'jsonc',
  'json5',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'mts',
  'cts',
  'vue',
  'svelte',
  'astro',
  'css',
  'scss',
  'sass',
  'less',
  'styl',
  'html',
  'htm',
  'xhtml',
  'xml',
  'yaml',
  'yml',
  'toml',
  'csv',
  'tsv',
  'log',
  'ini',
  'cfg',
  'conf',
  'properties',
  'env',
  'gitignore',
  'dockerignore',
  'py',
  'pyw',
  'rb',
  'go',
  'rs',
  'java',
  'kt',
  'kts',
  'swift',
  'dart',
  'scala',
  'groovy',
  'gradle',
  'c',
  'h',
  'cc',
  'cpp',
  'cxx',
  'hpp',
  'cs',
  'm',
  'mm',
  'php',
  'pl',
  'pm',
  'lua',
  'r',
  'jl',
  'ex',
  'exs',
  'erl',
  'hrl',
  'hs',
  'clj',
  'cljs',
  'fs',
  'fsx',
  'vb',
  'asm',
  'sh',
  'bash',
  'zsh',
  'fish',
  'ps1',
  'bat',
  'cmd',
  'sql',
  'graphql',
  'gql',
  'proto',
  'prisma',
  'sol',
  'makefile',
  'dockerfile',
  'lock',
  'diff',
  'patch',
  'tex',
]);
const ARCHIVE_EXTS = new Set([
  'zip',
  'rar',
  '7z',
  'tar',
  'gz',
  'tgz',
  'bz2',
  'tbz',
  'tbz2',
  'xz',
  'txz',
  'zst',
  'lz',
  'lzma',
  'cab',
  'iso',
  'jar',
  'war',
  'ear',
  'apk',
  'ipa',
]);

export const DEFAULT_FOLDER_NAMES = [
  'Pictures',
  'Videos',
  'Audio',
  'Docs',
  'Codes',
  'Archives',
  'Others',
];

const DOC_FOLDER_EXTS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'ppt',
  'pptx',
  'txt',
  'md',
  'markdown',
  'rtf',
  'odt',
  'ods',
  'odp',
]);

const CODE_FOLDER_EXTS = new Set([
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'rb',
  'go',
  'rs',
  'java',
  'c',
  'cpp',
  'h',
  'cs',
  'php',
  'html',
  'htm',
  'css',
  'scss',
  'json',
  'xml',
  'yaml',
  'yml',
  'sql',
  'sh',
  'ps1',
  'ini',
  'env',
  'log',
]);

export function resolveDefaultFolderName(filename = '', mimeType = '') {
  const category = getFileCategory(filename, mimeType, 'file');
  const ext = getFileExtension(filename);

  if (category === FILE_CATEGORIES.IMAGE) return 'Pictures';
  if (category === FILE_CATEGORIES.VIDEO) return 'Videos';
  if (category === FILE_CATEGORIES.AUDIO) return 'Audio';
  if (category === FILE_CATEGORIES.ARCHIVE) return 'Archives';
  if (category === FILE_CATEGORIES.PDF || DOC_FOLDER_EXTS.has(ext)) return 'Docs';
  if (CODE_FOLDER_EXTS.has(ext) || category === FILE_CATEGORIES.CODE) return 'Codes';
  return 'Others';
}

export function getFileExtension(filename = '') {
  const parts = String(filename).split('.');
  if (parts.length < 2) return '';
  return parts.pop().toLowerCase();
}

export function getFileCategory(filename = '', mimeType = '', type = 'file') {
  if (type === 'folder') return FILE_CATEGORIES.FOLDER;
  const ext = getFileExtension(filename);
  const mime = (mimeType || '').toLowerCase();

  if (mime.startsWith('image/') || IMAGE_EXTS.has(ext)) return FILE_CATEGORIES.IMAGE;
  if (mime.startsWith('video/') || VIDEO_EXTS.has(ext)) return FILE_CATEGORIES.VIDEO;
  if (mime.startsWith('audio/') || AUDIO_EXTS.has(ext)) return FILE_CATEGORIES.AUDIO;
  if (mime === 'application/pdf' || ext === 'pdf') return FILE_CATEGORIES.PDF;
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/javascript' ||
    mime === 'application/xml' ||
    CODE_TEXT_EXTS.has(ext)
  ) {
    return FILE_CATEGORIES.CODE;
  }
  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('archive') ||
    ARCHIVE_EXTS.has(ext)
  ) {
    return FILE_CATEGORIES.ARCHIVE;
  }
  return FILE_CATEGORIES.OTHER;
}

export function isPreviewable(item) {
  if (!item || item.type === 'folder') return false;
  const category = item.category || getFileCategory(item.name, item.mimeType, item.type);
  return [
    FILE_CATEGORIES.IMAGE,
    FILE_CATEGORIES.VIDEO,
    FILE_CATEGORIES.AUDIO,
    FILE_CATEGORIES.PDF,
    FILE_CATEGORIES.CODE,
  ].includes(category);
}

export function isEditableDocument(item) {
  if (!item || item.type === 'folder') return false;
  const category = item.category || getFileCategory(item.name, item.mimeType, item.type);
  const ext = getFileExtension(item.name);
  return (
    category === FILE_CATEGORIES.CODE ||
    (item.mimeType || '').toLowerCase().startsWith('text/') ||
    ['html', 'htm', 'md', 'txt', 'doc', 'rtf', 'csv', 'json'].includes(ext)
  );
}

export function generateUniqueName(desiredName, existingNames, isFolder = false) {
  const normalized = new Set(existingNames.map((n) => n.toLowerCase()));
  if (!normalized.has(desiredName.toLowerCase())) {
    return desiredName;
  }

  let base = desiredName;
  let ext = '';
  if (!isFolder) {
    const dotIndex = desiredName.lastIndexOf('.');
    if (dotIndex > 0) {
      base = desiredName.slice(0, dotIndex);
      ext = desiredName.slice(dotIndex);
    }
  }

  let counter = 1;
  let candidate = `${base} (${counter})${ext}`;
  while (normalized.has(candidate.toLowerCase())) {
    counter += 1;
    candidate = `${base} (${counter})${ext}`;
  }
  return candidate;
}

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function triggerDownload(blob, filename) {
  const createUrl = typeof URL !== 'undefined' ? URL.createObjectURL : null;
  const revokeUrl = typeof URL !== 'undefined' ? URL.revokeObjectURL : null;
  if (typeof createUrl !== 'function') return;

  const url = createUrl(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.rel = 'noopener noreferrer';
  if (typeof anchor.download !== 'undefined') {
    anchor.download = filename || 'download';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  // Keep blob URL alive long enough for large downloads on mobile/PWA
  if (typeof revokeUrl === 'function') {
    const timer = setTimeout(() => {
      revokeUrl(url);
    }, 60000);
    if (typeof timer?.unref === 'function') {
      timer.unref();
    }
  }
}

export function triggerUrlDownload(url, filename) {
  if (!url) return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename || 'download';
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function isDescendantOrSelf(items, sourceId, targetParentId) {
  if (!targetParentId) return false;
  if (sourceId === targetParentId) return true;
  const byId = new Map(items.map((item) => [item.id, item]));
  let cursor = byId.get(targetParentId);
  const visited = new Set();
  while (cursor) {
    if (cursor.id === sourceId) return true;
    if (visited.has(cursor.id)) break;
    visited.add(cursor.id);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
  }
  return false;
}

export function collectDescendantIds(items, rootId) {
  const childrenByParent = new Map();
  items.forEach((item) => {
    const key = item.parentId || null;
    if (!childrenByParent.has(key)) childrenByParent.set(key, []);
    childrenByParent.get(key).push(item.id);
  });

  const collected = [];
  const stack = [rootId];
  const seen = new Set();

  while (stack.length > 0) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    collected.push(current);
    const kids = childrenByParent.get(current) || [];
    for (let i = 0; i < kids.length; i += 1) {
      stack.push(kids[i]);
    }
  }
  return collected;
}

export function getFolderPath(items, folderId) {
  if (!folderId) return [];
  const byId = new Map(items.map((item) => [item.id, item]));
  const path = [];
  let cursor = byId.get(folderId);
  const visited = new Set();
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    path.unshift(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
  }
  return path;
}

export function isEffectivelyTrashed(byId, item) {
  let cursor = item;
  const visited = new Set();
  while (cursor && !visited.has(cursor.id)) {
    if (cursor.trashed) return true;
    visited.add(cursor.id);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
  }
  return false;
}
