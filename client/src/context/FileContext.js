import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  FILE_CATEGORIES,
  MAX_FILE_SIZE,
  MAX_STORAGE_QUOTA,
  PAGES,
} from '../utils/constants';
import { useAuth } from '../hooks/useAuth';
import {
  createAdminRequest,
  createVaultJoin,
  fetchUserAdminRequests,
  fetchUserVaultJoins,
  findUserByDocId,
  updateVaultJoinStatus,
} from '../local/store';
import { resolveFileBlobForDownload } from '../local/files';
import {
  clearAllBlobs,
  deleteFileBlob,
  getFileBlob,
  saveFileBlob,
} from '../utils/db';
import {
  collectDescendantIds,
  DEFAULT_FOLDER_NAMES,
  generateId,
  generateUniqueName,
  getFileCategory,
  getFolderPath,
  isDescendantOrSelf,
  isEffectivelyTrashed,
  resolveDefaultFolderName,
  triggerDownload,
  triggerUrlDownload,
} from '../utils/fileHelpers';
import { formatBytes } from '../utils/formatters';
import { fileApi } from '../api/fileApi';
import { folderApi } from '../api/folderApi';
import { trashApi } from '../api/trashApi';
import {
  fetchWorkspaceItems,
  replaceWorkspaceFileContent,
  uploadWorkspaceFile,
} from '../api/workspace';
import {
  clearAppStorage,
  getMetadata,
  getSettings,
  isInitialized,
  markInitialized,
  saveMetadata,
  saveSettings,
} from '../utils/storage';

const FileContext = createContext(null);

const WELCOME_MARKDOWN = `# Welcome to DocuCore

DocuCore is a fast, privacy-first file manager running entirely in your browser.

## Highlights
- **Local Binary Storage**: Uploaded files are persisted in IndexedDB while folder structure stays synced in localStorage.
- **Instant Previews**: Click any image, video, audio track, PDF, or text/code file to inspect it in the built-in viewer.
- **Safe Trash & Recovery**: Soft-deleted items can be restored anytime or permanently purged to reclaim quota.
- **Keyboard & Theme Ready**: Press Escape to close modals, or switch between Light and Dark studio themes in the header.
`;

const SAMPLE_NOTES_TEXT = `DocuCore — Quick Scratchpad
=====================================
Project: Q4 Brand Refresh
Quota Cap: 10 GB (No per-file size limit)

Checklist:
[x] Organize Design Assets & Documents folders
[x] Enable Dark / Light theme tokens
[ ] Upload high-res assets via drag-and-drop
`;

async function createSeedData() {
  const now = Date.now();
  const designFolderId = generateId();
  const docsFolderId = generateId();
  const welcomeId = generateId();
  const notesId = generateId();

  const welcomeBlob = new Blob([WELCOME_MARKDOWN], { type: 'text/markdown' });
  const notesBlob = new Blob([SAMPLE_NOTES_TEXT], { type: 'text/plain' });

  try {
    await Promise.all([
      saveFileBlob(welcomeId, welcomeBlob),
      saveFileBlob(notesId, notesBlob),
    ]);
  } catch {
    // Graceful fallback if IndexedDB is unavailable in restricted contexts
  }

  const seedItems = [
    {
      id: designFolderId,
      name: 'Design Assets',
      type: 'folder',
      category: FILE_CATEGORIES.FOLDER,
      parentId: null,
      size: 0,
      mimeType: '',
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 3600000 * 4,
      updatedAt: now - 3600000 * 4,
    },
    {
      id: docsFolderId,
      name: 'Documents',
      type: 'folder',
      category: FILE_CATEGORIES.FOLDER,
      parentId: null,
      size: 0,
      mimeType: '',
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 3600000 * 3,
      updatedAt: now - 3600000 * 2,
    },
    {
      id: welcomeId,
      name: 'Welcome-to-DocuCore.md',
      type: 'file',
      category: FILE_CATEGORIES.CODE,
      parentId: null,
      size: welcomeBlob.size,
      mimeType: 'text/markdown',
      starred: true,
      trashed: false,
      trashedAt: null,
      createdAt: now - 3600000 * 2,
      updatedAt: now - 3600000 * 2,
    },
    {
      id: notesId,
      name: 'Sample-Notes.txt',
      type: 'file',
      category: FILE_CATEGORIES.CODE,
      parentId: docsFolderId,
      size: notesBlob.size,
      mimeType: 'text/plain',
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 3600000,
      updatedAt: now - 3600000,
    },
    ...DEFAULT_FOLDER_NAMES.map((folderName, idx) => ({
      id: generateId(),
      name: folderName,
      type: 'folder',
      category: FILE_CATEGORIES.FOLDER,
      parentId: null,
      size: 0,
      mimeType: '',
      starred: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 3600000 * 5 + idx * 1000,
      updatedAt: now - 3600000 * 5 + idx * 1000,
    })),
  ];

  saveMetadata(seedItems);
  markInitialized();
  return seedItems;
}

function findMissingDefaultFolderNames(existingItems) {
  const existingNames = new Set(
    existingItems
      .filter((i) => i.type === 'folder' && !i.parentId && !i.trashed)
      .map((i) => String(i.name || '').trim().toLowerCase())
  );
  return DEFAULT_FOLDER_NAMES.filter((name) => !existingNames.has(name.toLowerCase()));
}

export function FileProvider({ children }) {
  const { user } = useAuth();
  const initialSettings = useMemo(() => getSettings(), []);

  const [items, setItems] = useState(() => (user && isInitialized() ? getMetadata() : []));
  const [isLoading, setIsLoading] = useState(() => (user ? !isInitialized() : false));
  const [isUploading, setIsUploading] = useState(false);

  const [currentPage, setCurrentPage] = useState(PAGES.DASHBOARD);
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [sortBy, setSortBy] = useState(initialSettings.sortBy);
  const [sortOrder, setSortOrder] = useState(initialSettings.sortOrder);
  const [viewMode, setViewMode] = useState(initialSettings.viewMode);
  const [theme, setTheme] = useState(initialSettings.theme);

  const [previewItem, setPreviewItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [incomingJoinRequests, setIncomingJoinRequests] = useState([]);
  const [joinedVaults, setJoinedVaults] = useState([]);
  const [joinedSharedFiles, setJoinedSharedFiles] = useState([]);
  const [adminRequests, setAdminRequests] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [loadingState, setLoadingState] = useState({ active: false, label: '' });
  const toastTimersRef = useRef(new Map());
  const loadingTimerRef = useRef(null);

  const refreshRemoteItems = useCallback(async () => {
    const remoteItems = await fetchWorkspaceItems();
    setItems(remoteItems);
    markInitialized();
    return remoteItems;
  }, []);

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Persist user settings
  useEffect(() => {
    saveSettings({ theme, viewMode, sortBy, sortOrder });
  }, [theme, viewMode, sortBy, sortOrder]);

  // Persist metadata after initial hydration
  useEffect(() => {
    if (user && !isLoading) {
      saveMetadata(items);
    }
  }, [user, items, isLoading]);

  // Hydrate the local workspace (seed IndexedDB on first visit) when signed in
  const activeUserUid = user?.uid || null;
  useEffect(() => {
    let active = true;

    if (!activeUserUid) {
      setItems([]);
      setPreviewItem(null);
      setEditingItem(null);
      setIsLoading(false);
      return undefined;
    }

    if (!user?.isDemo) {
      setIsLoading(true);
      fetchWorkspaceItems()
        .then((remoteItems) => {
          if (active) {
            setItems(remoteItems);
            markInitialized();
          }
        })
        .catch(() => {
          if (active) setItems([]);
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
      return () => { active = false; };
    }

    if (!isInitialized()) {
      createSeedData().then((seedItems) => {
        if (active) {
          setItems(seedItems);
          setIsLoading(false);
        }
      });
    } else {
      const localItems = getMetadata();
      if (localItems.length > 0) {
        const missing = findMissingDefaultFolderNames(localItems);
        const now = Date.now();
        const createdLocal = missing.map((folderName, idx) => ({
          id: generateId(),
          name: folderName,
          type: 'folder',
          category: FILE_CATEGORIES.FOLDER,
          parentId: null,
          size: 0,
          mimeType: '',
          starred: false,
          trashed: false,
          trashedAt: null,
          createdAt: now + idx,
          updatedAt: now + idx,
        }));
        setItems(createdLocal.length > 0 ? [...localItems, ...createdLocal] : localItems);
      } else {
        setItems(localItems);
      }
      setIsLoading(false);
    }

    return () => {
      active = false;
    };
  }, [activeUserUid, user?.isDemo]);

  // Hydrate Vault Join requests (Main User approvals + Approved Joined Vaults)
  const refreshVaultJoins = useCallback(async () => {
    if (!user) {
      setIncomingJoinRequests([]);
      setJoinedVaults([]);
      setJoinedSharedFiles([]);
      return;
    }

    try {
      const { incomingRequests, joinedVaults: myJoins } = await fetchUserVaultJoins(user);
      setIncomingJoinRequests(incomingRequests);
      setJoinedVaults(myJoins);
      // Vault join approvals are stored remotely; shared-file delivery is not implemented yet.
      setJoinedSharedFiles([]);
    } catch {
      // Non-fatal
    }
  }, [user]);

  useEffect(() => {
    refreshVaultJoins();
  }, [refreshVaultJoins]);

  const refreshAdminRequests = useCallback(async () => {
    if (!user) {
      setAdminRequests([]);
      return;
    }
    try {
      const list = await fetchUserAdminRequests(user);
      setAdminRequests(list);
    } catch {
      // Non-fatal
    }
  }, [user]);

  useEffect(() => {
    refreshAdminRequests();
  }, [refreshAdminRequests]);

  // Cleanup toast & loading timers on unmount
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
      if (loadingTimerRef.current) {
        clearTimeout(loadingTimerRef.current);
      }
    };
  }, []);

  const triggerActionLoading = useCallback((label = 'Loading…', durationMs = 1500) => {
    if (loadingTimerRef.current) {
      clearTimeout(loadingTimerRef.current);
    }
    setLoadingState({ active: true, label });
    loadingTimerRef.current = setTimeout(() => {
      setLoadingState({ active: false, label: '' });
      loadingTimerRef.current = null;
    }, Math.max(1400, durationMs));
  }, []);

  const removeToast = useCallback((id) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId) {
      clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'info', duration = 3600) => {
      const id = generateId();
      setToasts((prev) => [...prev.slice(-4), { id, message, type, duration }]);
      if (duration > 0) {
        const timerId = setTimeout(() => {
          removeToast(id);
        }, duration);
        toastTimersRef.current.set(id, timerId);
      }
      return id;
    },
    [removeToast]
  );

  const submitAdminRequest = useCallback(
    async ({ requestType, targetEmail = '', message }) => {
      if (!user) {
        addToast('Sign in first to send a request to Admin.', 'warning');
        return null;
      }
      const created = await createAdminRequest({
        user,
        requestType,
        targetEmail,
        message,
      });
      setAdminRequests((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      addToast('Request sent to Admin.', 'success');
      return created;
    },
    [user, addToast]
  );

  // Derived maps & collections
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const activeItems = useMemo(
    () => items.filter((item) => !isEffectivelyTrashed(itemsById, item)),
    [items, itemsById]
  );

  // Top-level trashed items (don't duplicate children whose parent is also trashed)
  const trashedItems = useMemo(
    () =>
      items.filter((item) => {
        if (!item.trashed) return false;
        if (!item.parentId) return true;
        const parent = itemsById.get(item.parentId);
        return !parent || !isEffectivelyTrashed(itemsById, parent);
      }),
    [items, itemsById]
  );

  const starredItems = useMemo(
    () => activeItems.filter((item) => item.starred),
    [activeItems]
  );

  const storageUsed = useMemo(
    () =>
      items.reduce(
        (sum, item) => (item.type === 'file' ? sum + (Number(item.size) || 0) : sum),
        0
      ),
    [items]
  );

  const effectiveStorageQuota = useMemo(
    () =>
      Number(user?.storageQuota) > 0
        ? Number(user.storageQuota)
        : MAX_STORAGE_QUOTA,
    [user]
  );

  const breadcrumbs = useMemo(
    () => getFolderPath(activeItems, currentFolderId),
    [activeItems, currentFolderId]
  );

  const sortItems = useCallback(
    (list) => {
      const dir = sortOrder === 'desc' ? -1 : 1;
      return [...list].sort((a, b) => {
        // Folders always appear before files
        if (a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        switch (sortBy) {
          case 'size':
            return ((a.size || 0) - (b.size || 0)) * dir;
          case 'updatedAt':
            return ((a.updatedAt || 0) - (b.updatedAt || 0)) * dir;
          case 'type':
            return (a.category || '').localeCompare(b.category || '') * dir;
          case 'name':
          default:
            return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * dir;
        }
      });
    },
    [sortBy, sortOrder]
  );

  const handleSetCurrentPage = useCallback(
    (nextPage) => {
      const pageLabels = {
        [PAGES.DASHBOARD]: 'Loading Dashboard…',
        [PAGES.FILES]: 'Opening My Files…',
        [PAGES.STARRED]: 'Loading Starred…',
        [PAGES.TRASH]: 'Opening Trash…',
        [PAGES.EDITOR]: 'Opening Doc Studio…',
        [PAGES.SETTINGS]: 'Opening Settings…',
      };
      setCurrentPage((prev) => {
        if (prev !== nextPage) {
          triggerActionLoading(pageLabels[nextPage] || 'Loading page…', 750);
        }
        return nextPage;
      });
    },
    [triggerActionLoading]
  );

  const handleSetSortBy = useCallback(
    (nextSort) => {
      triggerActionLoading('Sorting items…', 700);
      setSortBy(nextSort);
    },
    [triggerActionLoading]
  );

  const handleSetSortOrder = useCallback(
    (nextOrder) => {
      triggerActionLoading('Updating order…', 700);
      setSortOrder(nextOrder);
    },
    [triggerActionLoading]
  );

  const handleSetViewMode = useCallback(
    (nextView) => {
      triggerActionLoading(
        nextView === 'list' ? 'Switching to List view…' : 'Switching to Grid view…',
        700
      );
      setViewMode(nextView);
    },
    [triggerActionLoading]
  );

  const handleSetTheme = useCallback(
    (nextTheme) => {
      triggerActionLoading(
        nextTheme === 'dark' ? 'Applying Dark theme…' : 'Applying Light theme…',
        700
      );
      setTheme(nextTheme);
    },
    [triggerActionLoading]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      triggerActionLoading(
        next === 'dark' ? 'Applying Dark theme…' : 'Applying Light theme…',
        700
      );
      return next;
    });
  }, [triggerActionLoading]);

  const openFolder = useCallback(
    (folderId) => {
      triggerActionLoading(folderId ? 'Opening folder…' : 'Opening My Files…', 260);
      setCurrentFolderId(folderId || null);
      setCurrentPage(PAGES.FILES);
      setSearchQuery('');
    },
    [triggerActionLoading]
  );

  const navigateBreadcrumb = useCallback(
    (folderId) => {
      triggerActionLoading('Navigating folder…', 240);
      setCurrentFolderId(folderId || null);
      setSearchQuery('');
    },
    [triggerActionLoading]
  );

  const createFolder = useCallback(
    async (rawName, targetParentId = currentFolderId) => {
      const trimmed = String(rawName || '').trim();
      if (!trimmed) {
        addToast('Folder name cannot be empty.', 'error');
        return null;
      }
      if (/[/\\]/.test(trimmed)) {
        addToast('Folder name cannot contain slashes.', 'error');
        return null;
      }

      const siblingNames = activeItems
        .filter((i) => (i.parentId || null) === (targetParentId || null))
        .map((i) => i.name);

      const finalName = generateUniqueName(trimmed, siblingNames, true);
      const now = Date.now();

      if (!user?.isDemo) {
        try {
          const result = await folderApi.createFolder(finalName, targetParentId || null);
          const folder = {
            ...result.data.folder,
            type: 'folder',
            category: FILE_CATEGORIES.FOLDER,
          };
          setItems((prev) => [...prev, folder]);
          triggerActionLoading(`Creating "${folder.name}"…`, 300);
          addToast(`Created folder "${folder.name}".`, 'success');
          return folder;
        } catch (error) {
          addToast(error.message || 'Failed to create folder.', 'error');
          return null;
        }
      }

      const newFolder = {
        id: generateId(),
        name: finalName,
        type: 'folder',
        category: FILE_CATEGORIES.FOLDER,
        parentId: targetParentId || null,
        size: 0,
        mimeType: '',
        starred: false,
        trashed: false,
        trashedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      setItems((prev) => [...prev, newFolder]);
      triggerActionLoading(`Creating "${finalName}"…`, 300);
      addToast(`Created folder "${finalName}".`, 'success');
      return newFolder;
    },
    [activeItems, currentFolderId, user?.isDemo, addToast, triggerActionLoading]
  );

  const uploadFiles = useCallback(
    async (fileList, targetFolderId = currentFolderId) => {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      setIsUploading(true);
      let runningStorage = storageUsed;
      const workingItems = [...activeItems];
      const createdFolders = [];
      const createdFiles = [];
      const routedFolderNames = new Set();
      let skippedCount = 0;

      const ensureTargetFolderForUpload = async (fileName, mimeType) => {
        if (targetFolderId) {
          return {
            folderId: targetFolderId,
            folderName: itemsById.get(targetFolderId)?.name || '',
            autoRouted: false,
          };
        }

        const defaultName = resolveDefaultFolderName(fileName, mimeType);
        const existingFolder = workingItems.find(
          (i) =>
            i.type === 'folder' &&
            !i.parentId &&
            String(i.name || '').trim().toLowerCase() === defaultName.toLowerCase()
        );
        if (existingFolder) {
          return { folderId: existingFolder.id, folderName: existingFolder.name, autoRouted: true };
        }

        const folderNow = Date.now();
        let createdFolder;
        if (user?.isDemo) {
          createdFolder = {
            id: generateId(),
            name: defaultName,
            type: 'folder',
            category: FILE_CATEGORIES.FOLDER,
            parentId: null,
            size: 0,
            mimeType: '',
            starred: false,
            trashed: false,
            trashedAt: null,
            createdAt: folderNow,
            updatedAt: folderNow,
          };
        } else {
          const result = await folderApi.createFolder(defaultName, null);
          createdFolder = {
            ...result.data.folder,
            type: 'folder',
            category: FILE_CATEGORIES.FOLDER,
          };
        }

        if (createdFolder) {
          workingItems.push(createdFolder);
          createdFolders.push(createdFolder);
          return { folderId: createdFolder.id, folderName: createdFolder.name, autoRouted: true };
        }
        return { folderId: null, folderName: '', autoRouted: false };
      };

      try {
        for (const file of files) {
          if (MAX_FILE_SIZE && file.size > MAX_FILE_SIZE) {
            addToast(
              `"${file.name}" exceeds the ${formatBytes(MAX_FILE_SIZE, 0)} per-file limit.`,
              'warning'
            );
            skippedCount += 1;
            continue;
          }

          if (runningStorage + file.size > effectiveStorageQuota) {
            addToast(
              `Storage quota (${formatBytes(effectiveStorageQuota, 0)}) exceeded. Cannot upload "${file.name}".`,
              'error'
            );
            skippedCount += 1;
            continue;
          }

          const dest = await ensureTargetFolderForUpload(file.name, file.type);
          const destFolderId = dest.folderId || null;
          if (dest.autoRouted && dest.folderName) {
            routedFolderNames.add(dest.folderName);
          }

          const siblingNames = workingItems
            .filter((i) => (i.parentId || null) === destFolderId)
            .map((i) => i.name);

          const uniqueName = generateUniqueName(file.name, siblingNames, false);
          const now = Date.now();
          const category = getFileCategory(uniqueName, file.type, 'file');
          runningStorage += file.size;
          let localFile;
          if (user?.isDemo) {
            const id = generateId();
            await saveFileBlob(id, file);
            localFile = {
              id,
              name: uniqueName,
              type: 'file',
              category,
              parentId: destFolderId,
              size: file.size,
              mimeType: file.type || 'application/octet-stream',
              starred: false,
              trashed: false,
              trashedAt: null,
              createdAt: now,
              updatedAt: now,
            };
          } else {
            localFile = await uploadWorkspaceFile(file, { name: uniqueName, folderId: destFolderId });
            localFile.category = category;
          }
          workingItems.push(localFile);
          createdFiles.push(localFile);
        }

        if (createdFolders.length > 0 || createdFiles.length > 0) {
          setItems((prev) => {
            const existingIds = new Set(prev.map((i) => i.id));
            const additions = [...createdFolders, ...createdFiles].filter(
              (item) => item && !existingIds.has(item.id)
            );
            return [...prev, ...additions];
          });
        }

        if (createdFiles.length > 0) {
          triggerActionLoading('Finalizing upload…', 300);
          const foldersList = Array.from(routedFolderNames);
          if (createdFiles.length === 1) {
            addToast(
              foldersList.length === 1
                ? `Uploaded "${createdFiles[0].name}" to ${foldersList[0]}.`
                : `Uploaded "${createdFiles[0].name}".`,
              'success'
            );
          } else {
            addToast(
              foldersList.length > 0
                ? `Uploaded ${createdFiles.length} files to ${foldersList.join(', ')}.`
                : `Uploaded ${createdFiles.length} files.`,
              'success'
            );
          }
        } else if (skippedCount === 0) {
          addToast('No files were uploaded.', 'info');
        }
      } catch (err) {
        if (createdFolders.length > 0 || createdFiles.length > 0) {
          setItems((prev) => {
            const existingIds = new Set(prev.map((item) => item.id));
            return [...prev, ...[...createdFolders, ...createdFiles].filter((item) => !existingIds.has(item.id))];
          });
        }
        addToast(err?.message || 'Failed to store one or more files.', 'error');
      } finally {
        setIsUploading(false);
      }
    },
    [
      activeItems,
      itemsById,
      currentFolderId,
      storageUsed,
      effectiveStorageQuota,
      user?.isDemo,
      addToast,
      triggerActionLoading,
    ]
  );

  const renameItem = useCallback(
    async (id, rawName) => {
      const target = itemsById.get(id);
      if (!target) return false;
      const trimmed = String(rawName || '').trim();
      if (!trimmed) {
        addToast('Name cannot be empty.', 'error');
        return false;
      }
      if (/[/\\]/.test(trimmed)) {
        addToast('Name cannot contain slashes.', 'error');
        return false;
      }
      if (trimmed === target.name) return true;

      const siblingNames = activeItems
        .filter((i) => i.id !== id && (i.parentId || null) === (target.parentId || null))
        .map((i) => i.name);

      const finalName = generateUniqueName(trimmed, siblingNames, target.type === 'folder');
      const now = Date.now();

      const nextCategory =
        target.type === 'folder'
          ? FILE_CATEGORIES.FOLDER
          : getFileCategory(finalName, target.mimeType, 'file');
      let savedName = finalName;

      if (!user?.isDemo) {
        try {
          const result = target.type === 'folder'
            ? await folderApi.renameFolder(id, finalName)
            : await fileApi.renameFile(id, finalName);
          savedName = result.data?.folder?.name || result.data?.file?.name || finalName;
        } catch (error) {
          addToast(error.message || 'Failed to rename item.', 'error');
          return false;
        }
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                name: savedName,
                category: target.type === 'folder' ? nextCategory : getFileCategory(savedName, target.mimeType, 'file'),
                updatedAt: now,
              }
            : item
        )
      );
      setPreviewItem((prev) => (prev && prev.id === id ? { ...prev, name: savedName } : prev));
      triggerActionLoading('Renaming item…', 260);
      addToast(`Renamed to "${savedName}".`, 'success');
      return true;
    },
    [itemsById, activeItems, user?.isDemo, addToast, triggerActionLoading]
  );

  const moveItem = useCallback(
    async (id, targetParentId) => {
      const target = itemsById.get(id);
      if (!target) return false;
      const destId = targetParentId || null;

      if ((target.parentId || null) === destId) {
        return true;
      }

      if (target.type === 'folder' && isDescendantOrSelf(items, id, destId)) {
        addToast('Cannot move a folder into itself or its subfolders.', 'error');
        return false;
      }

      const siblingNames = activeItems
        .filter((i) => i.id !== id && (i.parentId || null) === destId)
        .map((i) => i.name);

      const finalName = generateUniqueName(target.name, siblingNames, target.type === 'folder');
      const now = Date.now();
      let movedName = finalName;

      if (!user?.isDemo) {
        try {
          const result = target.type === 'folder'
            ? await folderApi.moveFolder(id, destId)
            : await fileApi.moveFile(id, destId);
          movedName = result.data?.folder?.name || result.data?.file?.name || finalName;
        } catch (error) {
          addToast(error.message || 'Failed to move item.', 'error');
          return false;
        }
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, parentId: destId, ...(item.type === 'file' ? { folderId: destId } : {}), name: movedName, updatedAt: now }
            : item
        )
      );

      const destName = destId ? itemsById.get(destId)?.name || 'folder' : 'My Files';
      triggerActionLoading(`Moving to ${destName}…`, 280);
      addToast(`Moved "${movedName}" to ${destName}.`, 'success');
      return true;
    },
    [items, itemsById, activeItems, user?.isDemo, addToast, triggerActionLoading]
  );

  const toggleStar = useCallback(
    async (id) => {
      const target = itemsById.get(id);
      if (!target) return;
      const nextStar = !target.starred;
      if (!user?.isDemo) {
        try {
          if (target.type === 'folder') await folderApi.toggleStar(id, nextStar);
          else await fileApi.toggleStar(id, nextStar);
        } catch (error) {
          addToast(error.message || 'Failed to update Starred.', 'error');
          return;
        }
      }
      triggerActionLoading(nextStar ? 'Adding to Starred…' : 'Removing from Starred…', 220);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, starred: nextStar } : item))
      );
      setPreviewItem((prev) => (prev && prev.id === id ? { ...prev, starred: nextStar } : prev));
    },
    [itemsById, user?.isDemo, addToast, triggerActionLoading]
  );

  const softDelete = useCallback(
    async (id) => {
      const target = itemsById.get(id);
      if (!target) return;
      const now = Date.now();

      if (!user?.isDemo) {
        try {
          if (target.type === 'folder') await folderApi.trashFolder(id);
          else await fileApi.trashFile(id);
        } catch (error) {
          addToast(error.message || 'Failed to move item to Trash.', 'error');
          return;
        }
      }

      // If we are currently inside the folder being deleted, step up to its parent
      if (target.type === 'folder' && isDescendantOrSelf(items, id, currentFolderId)) {
        setCurrentFolderId(target.parentId || null);
      }

      triggerActionLoading('Moving to Trash…', 280);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, trashed: true, trashedAt: now } : item
        )
      );
      setPreviewItem((prev) => (prev && prev.id === id ? null : prev));
      addToast(`Moved "${target.name}" to Trash.`, 'info');
    },
    [items, itemsById, currentFolderId, user?.isDemo, addToast, triggerActionLoading]
  );

  const restoreItem = useCallback(
    async (id) => {
      const target = itemsById.get(id);
      if (!target) return;

      const parent = target.parentId ? itemsById.get(target.parentId) : null;
      const safeParentId =
        parent && !isEffectivelyTrashed(itemsById, parent) ? parent.id : null;

      const siblingNames = activeItems
        .filter((i) => i.id !== id && (i.parentId || null) === safeParentId)
        .map((i) => i.name);

      const finalName = generateUniqueName(target.name, siblingNames, target.type === 'folder');

      if (!user?.isDemo) {
        try {
          await trashApi.restore(target.type, id);
          await refreshRemoteItems();
          addToast(`Restored "${finalName}".`, 'success');
        } catch (error) {
          addToast(error.message || 'Failed to restore item.', 'error');
        }
        return;
      }

      triggerActionLoading('Restoring item…', 280);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                name: finalName,
                parentId: safeParentId,
                trashed: false,
                trashedAt: null,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      addToast(`Restored "${finalName}".`, 'success');
    },
    [itemsById, activeItems, user?.isDemo, refreshRemoteItems, addToast, triggerActionLoading]
  );

  const deletePermanently = useCallback(
    async (id) => {
      const target = itemsById.get(id);
      if (!target) return;

      triggerActionLoading('Deleting permanently…', 320);
      const idsToDelete = collectDescendantIds(items, id);
      const idSet = new Set(idsToDelete);
      const itemsToDelete = items.filter((item) => idSet.has(item.id));

      try {
        if (!user?.isDemo) {
          await trashApi.deleteForever(target.type, id);
        } else {
          await Promise.all(
            itemsToDelete
              .filter((item) => item.type === 'file')
              .map((file) => deleteFileBlob(file.id))
          );
        }
      } catch {
        addToast('Failed to delete the item permanently.', 'error');
        return;
      }

      setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
      setPreviewItem((prev) => (prev && idSet.has(prev.id) ? null : prev));
      setEditingItem((prev) => (prev && idSet.has(prev.id) ? null : prev));
      addToast(`Permanently deleted "${target.name}".`, 'info');
    },
    [items, itemsById, user?.isDemo, addToast, triggerActionLoading]
  );

  const emptyTrash = useCallback(async () => {
    const trashedIds = new Set();
    trashedItems.forEach((rootItem) => {
      collectDescendantIds(items, rootItem.id).forEach((descId) => trashedIds.add(descId));
    });

    if (trashedIds.size === 0) return;

    triggerActionLoading('Emptying Trash…', 320);
    const itemsToDelete = items.filter((item) => trashedIds.has(item.id));

    try {
      if (!user?.isDemo) {
        await trashApi.empty();
      } else {
        await Promise.all(
          itemsToDelete
            .filter((item) => item.type === 'file')
            .map((file) => deleteFileBlob(file.id))
        );
      }
    } catch {
      addToast('Failed to empty Trash.', 'error');
      return;
    }

    setItems((prev) => prev.filter((item) => !trashedIds.has(item.id)));
    addToast('Trash emptied permanently.', 'success');
  }, [items, trashedItems, user?.isDemo, addToast, triggerActionLoading]);

  const resolveItemBlob = useCallback(
    async (item) => {
      if (user?.isDemo) {
        return resolveFileBlobForDownload(item, {
          getLocalBlob: getFileBlob,
          saveLocalBlob: saveFileBlob,
        });
      }
      const result = await fileApi.getDownloadUrl(item.id);
      const response = await fetch(result.data.downloadUrl);
      if (!response.ok) throw new Error('Could not download file contents.');
      return response.blob();
    },
    [user?.isDemo]
  );

  const downloadItem = useCallback(
    async (id) => {
      const target =
        itemsById.get(id) || joinedSharedFiles.find((f) => f.id === id);
      if (!target) return;
      if (target.type === 'folder') {
        addToast('Open a folder to download its files.', 'info');
        return;
      }

      try {
        if (!user?.isDemo) {
          const result = await fileApi.getDownloadUrl(target.id);
          triggerUrlDownload(result.data.downloadUrl, target.name);
          addToast(`Downloading "${target.name}".`, 'success');
          return;
        }
        const blob = await resolveItemBlob(target);
        if (blob) {
          triggerDownload(blob, target.name);
          addToast(`Downloading "${target.name}".`, 'success');
          return;
        }
        if (target.downloadUrl) {
          triggerUrlDownload(target.downloadUrl, target.name);
          addToast(`Downloading "${target.name}".`, 'success');
          return;
        }
        addToast(`File binary for "${target.name}" was not found in storage.`, 'error');
      } catch {
        addToast(`Failed to download "${target.name}".`, 'error');
      }
    },
    [itemsById, joinedSharedFiles, user?.isDemo, resolveItemBlob, addToast]
  );

  const resyncFileBinary = useCallback(
    async (fileId, fileOrBlob) => {
      const target = itemsById.get(fileId);
      if (!target || !fileOrBlob) return null;

      try {
        if (!user?.isDemo) {
          const updatedTarget = await replaceWorkspaceFileContent(fileId, fileOrBlob);
          setItems((prev) => prev.map((it) => (it.id === fileId ? updatedTarget : it)));
          setPreviewItem((prev) => (prev?.id === fileId ? updatedTarget : prev));
          addToast(`Synced "${target.name}" to your MongoDB vault.`, 'success');
          return updatedTarget;
        }
        await saveFileBlob(fileId, fileOrBlob);
        const now = Date.now();
        const patch = {
          size: fileOrBlob.size,
          mimeType: fileOrBlob.type || target.mimeType || 'application/octet-stream',
          updatedAt: now,
        };

        const updatedTarget = { ...target, ...patch };
        setItems((prev) => prev.map((it) => (it.id === fileId ? updatedTarget : it)));
        setPreviewItem((prev) => (prev?.id === fileId ? updatedTarget : prev));
        addToast(`Synced "${target.name}" for local preview & download.`, 'success');
        return updatedTarget;
      } catch {
        addToast(`Failed to re-attach "${target.name}".`, 'error');
        return null;
      }
    },
    [itemsById, user?.isDemo, addToast]
  );

  const respondToJoinRequest = useCallback(
    async (joinId, status) => {
      try {
        await updateVaultJoinStatus(joinId, status);
        await refreshVaultJoins();
        addToast(
          status === 'approved'
            ? 'Approved vault access for user.'
            : 'Declined / revoked vault access.',
          status === 'approved' ? 'success' : 'info'
        );
      } catch {
        addToast('Failed to update join request status.', 'error');
      }
    },
    [refreshVaultJoins, addToast]
  );

  const requestVaultJoinByDocId = useCallback(
    async (ownerDocId) => {
      if (!user) {
        addToast('Sign in first to request vault access.', 'error');
        return null;
      }
      const trimmed = String(ownerDocId || '').trim();
      if (!trimmed) {
        addToast('Enter the owner’s DocuCore ID (for example DOC-00002).', 'error');
        return null;
      }

      const owner = await findUserByDocId(trimmed);
      if (!owner) {
        addToast(`No DocuCore account found with ID "${trimmed}".`, 'error');
        return null;
      }

      const ownerUid = owner.uid || owner.id;
      if (!ownerUid || ownerUid === user.uid) {
        addToast('You cannot join your own vault.', 'error');
        return null;
      }

      try {
        const join = await createVaultJoin({
          member: { uid: user.uid, email: user.email, name: user.name },
          owner: {
            uid: ownerUid,
            email: owner.email,
            name: owner.name || owner.email,
          },
        });
        await refreshVaultJoins();
        addToast(
          `Join request sent to ${owner.name || owner.email}. They must accept before you can open their files.`,
          'success'
        );
        return join;
      } catch {
        addToast('Failed to send the join request. Try again.', 'error');
        return null;
      }
    },
    [user, refreshVaultJoins, addToast]
  );

  const openInEditor = useCallback(
    (item = null) => {
      setPreviewItem(null);
      setEditingItem(item || null);
      setSearchQuery('');
      triggerActionLoading(
        item ? `Opening "${item.name}" in Doc Studio…` : 'Preparing Doc Studio…',
        1400
      );
      setCurrentPage(PAGES.EDITOR);
    },
    [triggerActionLoading]
  );

  const saveDocumentContent = useCallback(
    async ({ id = null, name, content, mimeType = 'text/html', folderId = currentFolderId }) => {
      const trimmed = String(name || '').trim();
      if (!trimmed) {
        addToast('Document name cannot be empty.', 'error');
        return null;
      }
      if (/[/\\]/.test(trimmed)) {
        addToast('Document name cannot contain slashes.', 'error');
        return null;
      }

      const blob = new Blob([content ?? ''], { type: mimeType });
      if (MAX_FILE_SIZE && blob.size > MAX_FILE_SIZE) {
        addToast(
          `"${trimmed}" exceeds the ${formatBytes(MAX_FILE_SIZE, 0)} per-file limit.`,
          'warning'
        );
        return null;
      }

      const existing = id ? itemsById.get(id) : null;
      const oldSize = existing ? Number(existing.size) || 0 : 0;
      const projectedStorage = storageUsed - oldSize + blob.size;

      if (projectedStorage > effectiveStorageQuota) {
        addToast(
          `Storage quota (${formatBytes(effectiveStorageQuota, 0)}) exceeded. Cannot save "${trimmed}".`,
          'error'
        );
        return null;
      }

      const now = Date.now();
      const targetParent = existing ? existing.parentId || null : folderId || null;
      const siblingNames = activeItems
        .filter((i) => i.id !== id && (i.parentId || null) === targetParent)
        .map((i) => i.name);

      const finalName = generateUniqueName(trimmed, siblingNames, false);
      const category = getFileCategory(finalName, mimeType, 'file');

      try {
        if (existing) {
          if (!user?.isDemo) {
            let updatedDoc = await replaceWorkspaceFileContent(existing.id, blob);
            if (finalName !== existing.name) {
              const renameResult = await fileApi.renameFile(existing.id, finalName);
              updatedDoc = { ...updatedDoc, name: renameResult.data?.file?.name || finalName };
            }
            updatedDoc = { ...updatedDoc, category, parentId: targetParent };
            setItems((prev) => prev.map((item) => (item.id === existing.id ? updatedDoc : item)));
            setEditingItem(updatedDoc);
            triggerActionLoading(`Saving "${updatedDoc.name}"…`, 1400);
            addToast(`Saved changes to "${updatedDoc.name}".`, 'success');
            return updatedDoc;
          }
          await saveFileBlob(existing.id, blob);

          const updatedDoc = {
            ...existing,
            name: finalName,
            mimeType,
            category,
            size: blob.size,
            updatedAt: now,
          };
          setItems((prev) => prev.map((item) => (item.id === existing.id ? updatedDoc : item)));
          setEditingItem(updatedDoc);
          triggerActionLoading(`Saving "${finalName}"…`, 1400);
          addToast(`Saved changes to "${finalName}".`, 'success');
          return updatedDoc;
        }

        if (!user?.isDemo) {
          const createdDoc = await uploadWorkspaceFile(blob, { name: finalName, folderId: targetParent });
          createdDoc.category = category;
          setItems((prev) => [...prev, createdDoc]);
          setEditingItem(createdDoc);
          triggerActionLoading(`Saving "${createdDoc.name}" to Vault…`, 1400);
          addToast(`Created "${createdDoc.name}" in My Files.`, 'success');
          return createdDoc;
        }

        const newId = generateId();
        await saveFileBlob(newId, blob);
        const createdDoc = {
          id: newId,
          name: finalName,
          type: 'file',
          category,
          parentId: targetParent,
          size: blob.size,
          mimeType,
          starred: false,
          trashed: false,
          trashedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        setItems((prev) => [...prev, createdDoc]);
        setEditingItem(createdDoc);
        triggerActionLoading(`Saving "${finalName}" to Vault…`, 1400);
        addToast(`Created "${finalName}" in My Files.`, 'success');
        return createdDoc;
      } catch (error) {
        addToast(error?.message || 'Failed to save document.', 'error');
        return null;
      }
    },
    [
      itemsById,
      activeItems,
      currentFolderId,
      storageUsed,
      effectiveStorageQuota,
      user?.isDemo,
      addToast,
      triggerActionLoading,
    ]
  );

  const exportBackup = useCallback(() => {
    triggerActionLoading('Preparing backup…', 260);
    const payload = {
      app: 'DocuCore',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: { theme, viewMode, sortBy, sortOrder },
      items,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    triggerDownload(blob, `docucore-backup-${new Date().toISOString().slice(0, 10)}.json`);
    addToast('Exported metadata backup JSON.', 'success');
  }, [items, theme, viewMode, sortBy, sortOrder, addToast, triggerActionLoading]);

  const clearAllData = useCallback(async () => {
    triggerActionLoading('Clearing workspace…', 340);
    if (!user?.isDemo) {
      try {
        const remoteItems = await refreshRemoteItems();
        await Promise.all(
          remoteItems
            .filter((item) => item.type === 'file' && !item.trashed)
            .map((item) => fileApi.trashFile(item.id))
        );
        await Promise.all(
          remoteItems
            .filter((item) => item.type === 'folder' && !item.parentId && !item.trashed)
            .map((item) => folderApi.trashFolder(item.id))
        );
        await trashApi.empty();
      } catch (error) {
        addToast(error.message || 'Failed to clear the MongoDB workspace.', 'error');
        return;
      }
    }
    try {
      await clearAllBlobs();
    } catch {
      // Ignore IndexedDB errors
    }
    clearAppStorage();
    markInitialized();
    setItems([]);
    setCurrentFolderId(null);
    setSearchQuery('');
    setPreviewItem(null);
    setEditingItem(null);
    setTheme(DEFAULT_SETTINGS.theme);
    setViewMode(DEFAULT_SETTINGS.viewMode);
    setSortBy(DEFAULT_SETTINGS.sortBy);
    setSortOrder(DEFAULT_SETTINGS.sortOrder);
    addToast('All DocuCore files and settings cleared.', 'info');
  }, [user?.isDemo, refreshRemoteItems, addToast, triggerActionLoading]);

  const value = {
    items,
    activeItems,
    trashedItems,
    starredItems,
    breadcrumbs,
    isLoading,
    isUploading,
    loadingState,
    triggerActionLoading,
    currentPage,
    setCurrentPage: handleSetCurrentPage,
    currentFolderId,
    setCurrentFolderId,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy: handleSetSortBy,
    sortOrder,
    setSortOrder: handleSetSortOrder,
    viewMode,
    setViewMode: handleSetViewMode,
    theme,
    setTheme: handleSetTheme,
    toggleTheme,
    previewItem,
    setPreviewItem,
    editingItem,
    setEditingItem,
    openInEditor,
    saveDocumentContent,
    resolveItemBlob,
    incomingJoinRequests,
    joinedVaults,
    joinedSharedFiles,
    respondToJoinRequest,
    requestVaultJoinByDocId,
    refreshVaultJoins,
    adminRequests,
    submitAdminRequest,
    refreshAdminRequests,
    toasts,
    addToast,
    removeToast,
    storageUsed,
    storageQuota: effectiveStorageQuota,
    sortItems,
    openFolder,
    navigateBreadcrumb,
    createFolder,
    uploadFiles,
    renameItem,
    moveItem,
    toggleStar,
    softDelete,
    restoreItem,
    deletePermanently,
    emptyTrash,
    downloadItem,
    resyncFileBinary,
    exportBackup,
    clearAllData,
  };

  return <FileContext.Provider value={value}>{children}</FileContext.Provider>;
}

export default FileContext;
