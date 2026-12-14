export const STORAGE_KEYS = {
  ITEMS: 'vaultdrive_items',
  SETTINGS: 'vaultdrive_settings',
  INITIALIZED: 'vaultdrive_initialized',
};

export const DB_CONFIG = {
  NAME: 'vaultdrive_db',
  VERSION: 1,
  STORE: 'blobs',
};

export const MAX_FILE_SIZE = null; // No per-file size limit (bounded by user storage quota)
export const MAX_STORAGE_QUOTA = 10 * 1024 * 1024 * 1024; // 10 GB

export const PAGES = {
  DASHBOARD: 'dashboard',
  FILES: 'files',
  STARRED: 'starred',
  TRASH: 'trash',
  EDITOR: 'editor',
  SETTINGS: 'settings',
};

export const PAGE_TITLES = {
  [PAGES.DASHBOARD]: 'Dashboard',
  [PAGES.FILES]: 'My Files',
  [PAGES.STARRED]: 'Starred',
  [PAGES.TRASH]: 'Trash',
  [PAGES.EDITOR]: 'Doc Studio',
  [PAGES.SETTINGS]: 'Settings',
};

export const ADMIN_ROUTE_PATH = '/adminfilemanager';

export function isAdminRoutePath(pathname) {
  const clean = String(pathname || '').replace(/\/+$/, '').toLowerCase();
  return (
    clean === ADMIN_ROUTE_PATH ||
    clean.startsWith(`${ADMIN_ROUTE_PATH}/`) ||
    clean === '/admin' ||
    clean.startsWith('/admin/')
  );
}

export const ADMIN_PAGES = {
  DASHBOARD: 'dashboard',
  USERS: 'users',
  FILES: 'files',
  SHARES: 'shares',
  ACTIVITY: 'activity',
  SETTINGS: 'settings',
};

export const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'updatedAt', label: 'Modified' },
  { value: 'size', label: 'Size' },
  { value: 'type', label: 'Type' },
];

export const DEFAULT_SETTINGS = {
  theme: 'light',
  viewMode: 'grid',
  sortBy: 'name',
  sortOrder: 'asc',
};

export const FILE_CATEGORIES = {
  FOLDER: 'folder',
  IMAGE: 'image',
  VIDEO: 'video',
  AUDIO: 'audio',
  PDF: 'pdf',
  CODE: 'code',
  ARCHIVE: 'archive',
  OTHER: 'other',
};

export const CATEGORY_META = {
  [FILE_CATEGORIES.FOLDER]: {
    label: 'Folders',
    icon: 'folder',
    color: 'var(--cat-folder)',
    soft: 'var(--cat-folder-soft)',
  },
  [FILE_CATEGORIES.IMAGE]: {
    label: 'Images',
    icon: 'image',
    color: 'var(--cat-image)',
    soft: 'var(--cat-image-soft)',
  },
  [FILE_CATEGORIES.VIDEO]: {
    label: 'Video',
    icon: 'video',
    color: 'var(--cat-video)',
    soft: 'var(--cat-video-soft)',
  },
  [FILE_CATEGORIES.AUDIO]: {
    label: 'Audio',
    icon: 'audio',
    color: 'var(--cat-audio)',
    soft: 'var(--cat-audio-soft)',
  },
  [FILE_CATEGORIES.PDF]: {
    label: 'PDFs',
    icon: 'pdf',
    color: 'var(--cat-pdf)',
    soft: 'var(--cat-pdf-soft)',
  },
  [FILE_CATEGORIES.CODE]: {
    label: 'Docs & Code',
    icon: 'code',
    color: 'var(--cat-code)',
    soft: 'var(--cat-code-soft)',
  },
  [FILE_CATEGORIES.ARCHIVE]: {
    label: 'Archives',
    icon: 'archive',
    color: 'var(--cat-archive)',
    soft: 'var(--cat-archive-soft)',
  },
  [FILE_CATEGORIES.OTHER]: {
    label: 'Other',
    icon: 'file',
    color: 'var(--cat-other)',
    soft: 'var(--cat-other-soft)',
  },
};
