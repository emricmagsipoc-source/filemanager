const { foldersCollection, buildFolderDoc, serializeFolder } = require('../models/Folder');
const { filesCollection, serializeFile } = require('../models/File');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');
const { generateUniqueName, sanitizeFilename } = require('../utils/fileHelpers');
const { collectDescendantFolderIds, trashFolderTree } = require('../services/trashService');
const { logActivity } = require('../services/activityService');

async function buildBreadcrumbs(ownerId, folderId) {
  const chain = [];
  let cursor = folderId;
  const visited = new Set();

  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const snap = await foldersCollection().doc(cursor).get();
    if (!snap.exists) break;
    const data = snap.data();
    if (data.owner !== ownerId || data.trashed) break;
    chain.unshift({ id: snap.id, name: data.name });
    cursor = data.parentId || null;
  }

  return chain;
}

const createFolder = asyncHandler(async (req, res) => {
  const parentId = req.body.parentId || null;

  if (parentId) {
    const parentSnap = await foldersCollection().doc(parentId).get();
    if (!parentSnap.exists || parentSnap.data().owner !== req.user.uid || parentSnap.data().trashed) {
      throw new ApiError(404, 'Parent folder not found.');
    }
  }

  const siblingsSnap = await foldersCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  const siblingNames = siblingsSnap.docs
    .filter((d) => (d.data().parentId || null) === parentId)
    .map((d) => d.data().name);

  const cleanName = sanitizeFilename(req.body.name.trim());
  const uniqueName = generateUniqueName(cleanName, siblingNames, true);
  const folderPayload = buildFolderDoc({
    name: uniqueName,
    parentId,
    owner: req.user.uid,
  });

  const docRef = await foldersCollection().add(folderPayload);

  await logActivity({
    userId: req.user.uid,
    action: 'create_folder',
    targetType: 'folder',
    targetId: docRef.id,
    targetName: uniqueName,
    details: { parentId },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Folder created successfully.',
    data: { folder: { id: docRef.id, ...folderPayload } },
  });
});

const listFolders = asyncHandler(async (req, res) => {
  const { parentId, starred } = req.query;
  const snap = await foldersCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  let folders = snap.docs.map((d) => serializeFolder(d));

  if (parentId === 'root' || parentId === '') {
    folders = folders.filter((f) => !f.parentId);
  } else if (parentId !== undefined) {
    folders = folders.filter((f) => f.parentId === parentId);
  }

  if (starred === 'true') folders = folders.filter((f) => f.starred);
  folders.sort((a, b) => a.name.localeCompare(b.name));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Folders fetched.',
    data: { folders },
  });
});

const getFolderContents = asyncHandler(async (req, res) => {
  const rawId = req.params.id;
  const isRoot = !rawId || rawId === 'root';
  let currentFolder = null;

  if (!isRoot) {
    const folderSnap = await foldersCollection().doc(rawId).get();
    if (
      !folderSnap.exists ||
      folderSnap.data().owner !== req.user.uid ||
      folderSnap.data().trashed
    ) {
      throw new ApiError(404, 'Folder not found.');
    }
    currentFolder = serializeFolder(folderSnap);
  }

  const targetId = currentFolder ? currentFolder.id : null;

  const [allFoldersSnap, allFilesSnap, breadcrumbs] = await Promise.all([
    foldersCollection().where('owner', '==', req.user.uid).where('trashed', '==', false).get(),
    filesCollection().where('owner', '==', req.user.uid).where('trashed', '==', false).get(),
    targetId ? buildBreadcrumbs(req.user.uid, targetId) : Promise.resolve([]),
  ]);

  const folders = allFoldersSnap.docs
    .map((d) => serializeFolder(d))
    .filter((f) => (f.parentId || null) === targetId)
    .sort((a, b) => a.name.localeCompare(b.name));

  const files = allFilesSnap.docs
    .map((d) => serializeFile(d))
    .filter((f) => (f.folderId || null) === targetId)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Folder contents fetched.',
    data: {
      folder: currentFolder,
      breadcrumbs,
      folders,
      files,
    },
  });
});

const renameFolder = asyncHandler(async (req, res) => {
  const folder = req.resource;
  if (folder.trashed) {
    throw new ApiError(400, 'Cannot rename a folder in Trash. Restore it first.');
  }

  const desiredName = sanitizeFilename(req.body.name.trim());
  const siblingsSnap = await foldersCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  const siblingNames = siblingsSnap.docs
    .filter((d) => d.id !== folder.id && (d.data().parentId || null) === (folder.parentId || null))
    .map((d) => d.data().name);

  const uniqueName = generateUniqueName(desiredName, siblingNames, true);
  const now = Date.now();

  await req.resourceRef.update({ name: uniqueName, updatedAt: now });

  await logActivity({
    userId: req.user.uid,
    action: 'rename',
    targetType: 'folder',
    targetId: folder.id,
    targetName: uniqueName,
    details: { from: folder.name, to: uniqueName },
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Folder renamed.',
    data: { folder: { ...folder, name: uniqueName, updatedAt: now } },
  });
});

const moveFolder = asyncHandler(async (req, res) => {
  const folder = req.resource;
  if (folder.trashed) {
    throw new ApiError(400, 'Cannot move a folder in Trash. Restore it first.');
  }

  const nextParentId = req.body.parentId || null;

  if (nextParentId) {
    const subtreeIds = await collectDescendantFolderIds(req.user.uid, folder.id);
    if (subtreeIds.includes(nextParentId)) {
      throw new ApiError(400, 'Cannot move a folder into itself or one of its subfolders.');
    }

    const parentSnap = await foldersCollection().doc(nextParentId).get();
    if (!parentSnap.exists || parentSnap.data().owner !== req.user.uid || parentSnap.data().trashed) {
      throw new ApiError(404, 'Destination parent folder not found.');
    }
  }

  const siblingsSnap = await foldersCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  const siblingNames = siblingsSnap.docs
    .filter((d) => d.id !== folder.id && (d.data().parentId || null) === nextParentId)
    .map((d) => d.data().name);

  const uniqueName = generateUniqueName(folder.name, siblingNames, true);
  const now = Date.now();

  await req.resourceRef.update({
    parentId: nextParentId,
    name: uniqueName,
    updatedAt: now,
  });

  await logActivity({
    userId: req.user.uid,
    action: 'move',
    targetType: 'folder',
    targetId: folder.id,
    targetName: uniqueName,
    details: { parentId: nextParentId },
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Folder moved.',
    data: { folder: { ...folder, parentId: nextParentId, name: uniqueName, updatedAt: now } },
  });
});

const toggleStarFolder = asyncHandler(async (req, res) => {
  const folder = req.resource;
  const nextStarred = typeof req.body.starred === 'boolean' ? req.body.starred : !folder.starred;
  const now = Date.now();

  await req.resourceRef.update({ starred: nextStarred, updatedAt: now });

  await logActivity({
    userId: req.user.uid,
    action: nextStarred ? 'star' : 'unstar',
    targetType: 'folder',
    targetId: folder.id,
    targetName: folder.name,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: nextStarred ? 'Folder starred.' : 'Folder removed from starred.',
    data: { folder: { ...folder, starred: nextStarred, updatedAt: now } },
  });
});

const trashFolder = asyncHandler(async (req, res) => {
  const folder = req.resource;
  if (folder.trashed) {
    throw new ApiError(400, 'Folder is already in Trash.');
  }

  await trashFolderTree(req.user.uid, folder.id);

  await logActivity({
    userId: req.user.uid,
    action: 'trash',
    targetType: 'folder',
    targetId: folder.id,
    targetName: folder.name,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Folder and its contents moved to Trash.',
    data: null,
  });
});

module.exports = {
  createFolder,
  listFolders,
  getFolderContents,
  renameFolder,
  moveFolder,
  toggleStarFolder,
  trashFolder,
};
