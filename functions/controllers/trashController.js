const { filesCollection, serializeFile } = require('../models/File');
const { foldersCollection, serializeFolder } = require('../models/Folder');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');
const {
  restoreFolderTree,
  permanentlyDeleteFile,
  permanentlyDeleteFolderTree,
  batchDeleteDocs,
} = require('../services/trashService');
const { deleteManyStorageObjects } = require('../services/storageService');
const { recalculateUserStorage } = require('../services/quotaService');
const { logActivity } = require('../services/activityService');

const listTrash = asyncHandler(async (req, res) => {
  const [foldersSnap, filesSnap] = await Promise.all([
    foldersCollection().where('owner', '==', req.user.uid).where('trashed', '==', true).get(),
    filesCollection().where('owner', '==', req.user.uid).where('trashed', '==', true).get(),
  ]);

  const folders = foldersSnap.docs
    .map((d) => serializeFolder(d))
    .sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0));

  const files = filesSnap.docs
    .map((d) => serializeFile(d))
    .sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Trash items fetched.',
    data: { folders, files },
  });
});

const restoreItem = asyncHandler(async (req, res) => {
  const { type, id } = req.params;

  if (type === 'folder') {
    const snap = await foldersCollection().doc(id).get();
    if (!snap.exists || snap.data().owner !== req.user.uid || !snap.data().trashed) {
      throw new ApiError(404, 'Trashed folder not found.');
    }

    await restoreFolderTree(req.user.uid, id, snap.data());

    await logActivity({
      userId: req.user.uid,
      action: 'restore',
      targetType: 'folder',
      targetId: id,
      targetName: snap.data().name,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Folder restored successfully.',
      data: { id, type: 'folder' },
    });
  }

  if (type === 'file') {
    const snap = await filesCollection().doc(id).get();
    if (!snap.exists || snap.data().owner !== req.user.uid || !snap.data().trashed) {
      throw new ApiError(404, 'Trashed file not found.');
    }

    const fileData = snap.data();
    let nextFolderId = fileData.folderId || null;

    if (nextFolderId) {
      const parentSnap = await foldersCollection().doc(nextFolderId).get();
      if (!parentSnap.exists || parentSnap.data().trashed) {
        nextFolderId = null;
      }
    }

    const now = Date.now();
    await snap.ref.update({
      folderId: nextFolderId,
      trashed: false,
      trashedAt: null,
      updatedAt: now,
    });

    await logActivity({
      userId: req.user.uid,
      action: 'restore',
      targetType: 'file',
      targetId: id,
      targetName: fileData.name,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'File restored successfully.',
      data: { file: { id, ...fileData, folderId: nextFolderId, trashed: false, trashedAt: null } },
    });
  }

  throw new ApiError(400, 'Item type must be "file" or "folder".');
});

const deleteForever = asyncHandler(async (req, res) => {
  const { type, id } = req.params;

  if (type === 'file') {
    const snap = await filesCollection().doc(id).get();
    if (!snap.exists || snap.data().owner !== req.user.uid) {
      throw new ApiError(404, 'File not found.');
    }

    const fileDoc = serializeFile(snap);
    const storageUsed = await permanentlyDeleteFile(fileDoc);

    await logActivity({
      userId: req.user.uid,
      action: 'delete_forever',
      targetType: 'file',
      targetId: id,
      targetName: fileDoc.name,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'File deleted permanently.',
      data: { storageUsed },
    });
  }

  if (type === 'folder') {
    const snap = await foldersCollection().doc(id).get();
    if (!snap.exists || snap.data().owner !== req.user.uid) {
      throw new ApiError(404, 'Folder not found.');
    }

    const name = snap.data().name;
    const summary = await permanentlyDeleteFolderTree(req.user.uid, id);

    await logActivity({
      userId: req.user.uid,
      action: 'delete_forever',
      targetType: 'folder',
      targetId: id,
      targetName: name,
      details: summary,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Folder and all contents deleted permanently.',
      data: summary,
    });
  }

  throw new ApiError(400, 'Item type must be "file" or "folder".');
});

const emptyTrash = asyncHandler(async (req, res) => {
  const uid = req.user.uid;
  const [filesSnap, foldersSnap] = await Promise.all([
    filesCollection().where('owner', '==', uid).where('trashed', '==', true).get(),
    foldersCollection().where('owner', '==', uid).where('trashed', '==', true).get(),
  ]);

  const storagePaths = filesSnap.docs.map((d) => d.data().storagePath).filter(Boolean);
  await deleteManyStorageObjects(storagePaths);

  await Promise.all([
    batchDeleteDocs(filesSnap.docs.map((d) => d.ref)),
    batchDeleteDocs(foldersSnap.docs.map((d) => d.ref)),
  ]);

  const storageUsed = await recalculateUserStorage(uid);

  await logActivity({
    userId: uid,
    action: 'empty_trash',
    targetType: 'trash',
    targetName: 'Trash',
    details: {
      deletedFiles: filesSnap.size,
      deletedFolders: foldersSnap.size,
    },
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Trash emptied successfully.',
    data: {
      deletedFiles: filesSnap.size,
      deletedFolders: foldersSnap.size,
      storageUsed,
    },
  });
});

module.exports = {
  listTrash,
  restoreItem,
  deleteForever,
  emptyTrash,
};
