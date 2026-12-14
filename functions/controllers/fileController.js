const { filesCollection, buildFileDoc, serializeFile } = require('../models/File');
const { foldersCollection } = require('../models/Folder');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');
const { sanitizeFilename, generateUniqueName, getFileCategory } = require('../utils/fileHelpers');
const {
  buildStoragePath,
  createSignedUploadUrl,
  createSignedDownloadUrl,
  getBucket,
  deleteStorageObject,
} = require('../services/storageService');
const { adjustUserStorage, assertQuotaAvailable } = require('../services/quotaService');
const { logActivity } = require('../services/activityService');

const getUploadUrl = asyncHandler(async (req, res) => {
  const { name, mimeType = 'application/octet-stream', size } = req.body;
  await assertQuotaAvailable(req.user, Number(size) || 0);

  const storagePath = buildStoragePath(req.user.uid, name);
  const uploadUrl = await createSignedUploadUrl(storagePath, mimeType, 'upload', Number(size) || 0);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Signed upload URL generated.',
    data: { uploadUrl, storagePath },
  });
});

const registerFile = asyncHandler(async (req, res) => {
  const {
    name,
    originalName,
    storagePath,
    size = 0,
    mimeType = 'application/octet-stream',
    folderId = null,
  } = req.body;

  if (!storagePath || !String(storagePath).startsWith(`users/${req.user.uid}/`)) {
    throw new ApiError(400, 'Invalid storagePath for authenticated user.');
  }

  const [uploadedContent] = await getBucket().find({
    _id: String(storagePath),
    'metadata.owner': req.user.uid,
  }).limit(1).toArray();
  if (!uploadedContent) throw new ApiError(400, 'Upload the file content before registering it.');
  if (uploadedContent.length !== Number(size)) throw new ApiError(400, 'Uploaded content size does not match the file metadata.');

  await assertQuotaAvailable(req.user, Number(size) || 0);

  if (folderId) {
    const folderSnap = await foldersCollection().doc(folderId).get();
    if (!folderSnap.exists || folderSnap.data().owner !== req.user.uid || folderSnap.data().trashed) {
      throw new ApiError(404, 'Target folder not found.');
    }
  }

  const siblingsSnap = await filesCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  const siblingNames = siblingsSnap.docs
    .filter((d) => (d.data().folderId || null) === (folderId || null))
    .map((d) => d.data().name);

  const cleanName = sanitizeFilename(name);
  const uniqueName = generateUniqueName(cleanName, siblingNames, false);

  const filePayload = buildFileDoc({
    name: uniqueName,
    originalName: originalName || cleanName,
    storagePath,
    size: Number(size) || 0,
    mimeType,
    owner: req.user.uid,
    folderId: folderId || null,
  });

  const docRef = await filesCollection().add(filePayload);
  await adjustUserStorage(req.user.uid, filePayload.size);

  await logActivity({
    userId: req.user.uid,
    action: 'upload',
    targetType: 'file',
    targetId: docRef.id,
    targetName: uniqueName,
    details: { size: filePayload.size, folderId },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'File metadata registered.',
    data: { file: { id: docRef.id, ...filePayload } },
  });
});

const getReplacementUploadUrl = asyncHandler(async (req, res) => {
  const file = req.resource;
  const size = Number(req.body.size);
  const mimeType = String(req.body.mimeType || file.mimeType || 'application/octet-stream');
  if (!Number.isFinite(size) || size < 0) throw new ApiError(400, 'Valid file size is required.');
  await assertQuotaAvailable({ ...req.user, storageUsed: Math.max(0, Number(req.user.storageUsed) - Number(file.size || 0)) }, size);
  const storagePath = buildStoragePath(req.user.uid, file.name);
  const uploadUrl = await createSignedUploadUrl(storagePath, mimeType, 'replace', size);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Replacement upload URL generated.',
    data: { uploadUrl, storagePath },
  });
});

const updateFileContent = asyncHandler(async (req, res) => {
  const file = req.resource;
  const size = Number(req.body.size);
  const mimeType = String(req.body.mimeType || 'application/octet-stream');
  const storagePath = String(req.body.storagePath || '');
  if (!Number.isFinite(size) || size < 0) throw new ApiError(400, 'Valid file size is required.');
  if (!storagePath.startsWith(`users/${req.user.uid}/`)) throw new ApiError(400, 'Invalid uploaded content path.');
  const delta = size - Number(file.size || 0);
  if (delta > 0) await assertQuotaAvailable(req.user, delta);
  const [uploadedContent] = await getBucket().find({
    _id: storagePath,
    'metadata.owner': req.user.uid,
  }).limit(1).toArray();
  if (!uploadedContent || uploadedContent.length !== size) throw new ApiError(400, 'Uploaded content size does not match the file metadata.');
  const now = Date.now();
  await req.resourceRef.update({ storagePath, size, mimeType, category: getFileCategory(mimeType, file.name), updatedAt: now });
  await adjustUserStorage(req.user.uid, delta);
  if (file.storagePath && file.storagePath !== storagePath) await deleteStorageObject(file.storagePath);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'File content metadata updated.',
    data: { file: { ...file, storagePath, size, mimeType, updatedAt: now } },
  });
});

const listFiles = asyncHandler(async (req, res) => {
  const { folderId, starred, category, sortBy = 'updatedAt', sortOrder = 'desc' } = req.query;
  const snapshot = await filesCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  let files = snapshot.docs.map((d) => serializeFile(d));

  if (folderId === 'root' || folderId === '') {
    files = files.filter((f) => !f.folderId);
  } else if (folderId !== undefined) {
    files = files.filter((f) => f.folderId === folderId);
  }

  if (starred === 'true') files = files.filter((f) => f.starred);
  if (category) files = files.filter((f) => f.category === category);

  const dir = sortOrder === 'asc' ? 1 : -1;
  files.sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name) * dir;
    if (sortBy === 'size') return ((a.size || 0) - (b.size || 0)) * dir;
    return ((a[sortBy] || 0) - (b[sortBy] || 0)) * dir;
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Files fetched.',
    data: { files },
  });
});

const getFileById = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'File details fetched.',
    data: { file: req.resource },
  });
});

const getDownloadUrl = asyncHandler(async (req, res) => {
  const fileDoc = req.resource;
  const downloadUrl = await createSignedDownloadUrl(fileDoc.storagePath, fileDoc.name);

  await logActivity({
    userId: req.user.uid,
    action: 'download',
    targetType: 'file',
    targetId: fileDoc.id,
    targetName: fileDoc.name,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Download URL generated.',
    data: { downloadUrl, file: fileDoc },
  });
});

const renameFile = asyncHandler(async (req, res) => {
  const fileDoc = req.resource;
  if (fileDoc.trashed) {
    throw new ApiError(400, 'Cannot rename a file in Trash. Restore it first.');
  }

  const desiredName = sanitizeFilename(req.body.name.trim());
  const siblingsSnap = await filesCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  const siblingNames = siblingsSnap.docs
    .filter((d) => d.id !== fileDoc.id && (d.data().folderId || null) === (fileDoc.folderId || null))
    .map((d) => d.data().name);

  const uniqueName = generateUniqueName(desiredName, siblingNames, false);
  const nextCategory = getFileCategory(fileDoc.mimeType, uniqueName);
  const now = Date.now();

  await req.resourceRef.update({
    name: uniqueName,
    category: nextCategory,
    updatedAt: now,
  });

  await logActivity({
    userId: req.user.uid,
    action: 'rename',
    targetType: 'file',
    targetId: fileDoc.id,
    targetName: uniqueName,
    details: { from: fileDoc.name, to: uniqueName },
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'File renamed.',
    data: { file: { ...fileDoc, name: uniqueName, category: nextCategory, updatedAt: now } },
  });
});

const moveFile = asyncHandler(async (req, res) => {
  const fileDoc = req.resource;
  if (fileDoc.trashed) {
    throw new ApiError(400, 'Cannot move a file in Trash. Restore it first.');
  }

  const targetFolderId = req.body.folderId || null;
  if (targetFolderId) {
    const folderSnap = await foldersCollection().doc(targetFolderId).get();
    if (!folderSnap.exists || folderSnap.data().owner !== req.user.uid || folderSnap.data().trashed) {
      throw new ApiError(404, 'Destination folder not found.');
    }
  }

  const siblingsSnap = await filesCollection()
    .where('owner', '==', req.user.uid)
    .where('trashed', '==', false)
    .get();

  const siblingNames = siblingsSnap.docs
    .filter((d) => d.id !== fileDoc.id && (d.data().folderId || null) === targetFolderId)
    .map((d) => d.data().name);

  const uniqueName = generateUniqueName(fileDoc.name, siblingNames, false);
  const now = Date.now();

  await req.resourceRef.update({
    folderId: targetFolderId,
    name: uniqueName,
    updatedAt: now,
  });

  await logActivity({
    userId: req.user.uid,
    action: 'move',
    targetType: 'file',
    targetId: fileDoc.id,
    targetName: uniqueName,
    details: { folderId: targetFolderId },
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'File moved.',
    data: { file: { ...fileDoc, folderId: targetFolderId, name: uniqueName, updatedAt: now } },
  });
});

const toggleStarFile = asyncHandler(async (req, res) => {
  const fileDoc = req.resource;
  const nextStarred = typeof req.body.starred === 'boolean' ? req.body.starred : !fileDoc.starred;
  const now = Date.now();

  await req.resourceRef.update({ starred: nextStarred, updatedAt: now });

  await logActivity({
    userId: req.user.uid,
    action: nextStarred ? 'star' : 'unstar',
    targetType: 'file',
    targetId: fileDoc.id,
    targetName: fileDoc.name,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: nextStarred ? 'File starred.' : 'File removed from starred.',
    data: { file: { ...fileDoc, starred: nextStarred, updatedAt: now } },
  });
});

const trashFile = asyncHandler(async (req, res) => {
  const fileDoc = req.resource;
  if (fileDoc.trashed) {
    throw new ApiError(400, 'File is already in Trash.');
  }

  const now = Date.now();
  await req.resourceRef.update({ trashed: true, trashedAt: now, updatedAt: now });

  await logActivity({
    userId: req.user.uid,
    action: 'trash',
    targetType: 'file',
    targetId: fileDoc.id,
    targetName: fileDoc.name,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'File moved to Trash.',
    data: { file: { ...fileDoc, trashed: true, trashedAt: now, updatedAt: now } },
  });
});

module.exports = {
  getUploadUrl,
  getReplacementUploadUrl,
  updateFileContent,
  registerFile,
  listFiles,
  getFileById,
  getDownloadUrl,
  renameFile,
  moveFile,
  toggleStarFile,
  trashFile,
};
