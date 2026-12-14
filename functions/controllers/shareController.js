const crypto = require('crypto');
const { shareLinksCollection, buildShareLinkDoc, serializeShareLink } = require('../models/ShareLink');
const { filesCollection, serializeFile } = require('../models/File');
const { foldersCollection, serializeFolder } = require('../models/Folder');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');
const { createSignedDownloadUrl } = require('../services/storageService');
const { logActivity } = require('../services/activityService');

const createShareLink = asyncHandler(async (req, res) => {
  const { itemType, itemId, permission = 'download', expiresInHours } = req.body;

  if (!['file', 'folder'].includes(itemType)) {
    throw new ApiError(400, 'itemType must be "file" or "folder".');
  }
  if (!itemId) {
    throw new ApiError(400, 'itemId is required.');
  }

  const targetSnap =
    itemType === 'file'
      ? await filesCollection().doc(itemId).get()
      : await foldersCollection().doc(itemId).get();

  if (!targetSnap.exists || targetSnap.data().owner !== req.user.uid || targetSnap.data().trashed) {
    throw new ApiError(404, `${itemType} not found.`);
  }

  let expiresAt = null;
  if (expiresInHours !== undefined && expiresInHours !== null && Number(expiresInHours) > 0) {
    expiresAt = Date.now() + Number(expiresInHours) * 60 * 60 * 1000;
  }

  const token = crypto.randomBytes(20).toString('hex');
  const payload = buildShareLinkDoc({
    token,
    itemType,
    itemId,
    owner: req.user.uid,
    permission,
    expiresAt,
  });

  const linkRef = await shareLinksCollection().add(payload);

  await logActivity({
    userId: req.user.uid,
    action: 'share',
    targetType: itemType,
    targetId: itemId,
    targetName: targetSnap.data().name,
    details: { shareId: linkRef.id, permission: payload.permission },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Share link created.',
    data: { shareLink: { id: linkRef.id, ...payload } },
  });
});

const listMyShareLinks = asyncHandler(async (req, res) => {
  const snap = await shareLinksCollection()
    .where('owner', '==', req.user.uid)
    .where('isRevoked', '==', false)
    .get();

  const links = snap.docs
    .map((d) => serializeShareLink(d))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Share links fetched.',
    data: { links },
  });
});

async function resolveValidShareLink(token) {
  const cleanToken = String(token || '').trim();
  if (!/^[a-f0-9]{16,128}$/i.test(cleanToken)) {
    throw new ApiError(400, 'Invalid share token format.');
  }

  const snap = await shareLinksCollection().where('token', '==', cleanToken).limit(1).get();
  if (snap.empty) {
    throw new ApiError(404, 'Share link is invalid or has been revoked.');
  }

  const linkDoc = snap.docs[0];
  const link = linkDoc.data();

  if (link.isRevoked) {
    throw new ApiError(404, 'Share link has been revoked.');
  }

  if (link.expiresAt && link.expiresAt < Date.now()) {
    throw new ApiError(410, 'This share link has expired.');
  }

  return { linkRef: linkDoc.ref, link: { id: linkDoc.id, ...link } };
}

const accessSharedItem = asyncHandler(async (req, res) => {
  const { linkRef, link } = await resolveValidShareLink(req.params.token);

  await linkRef.update({ accessCount: (link.accessCount || 0) + 1 });

  if (link.itemType === 'file') {
    const fileSnap = await filesCollection().doc(link.itemId).get();
    if (!fileSnap.exists || fileSnap.data().trashed) {
      throw new ApiError(404, 'Shared file is no longer available.');
    }

    const file = serializeFile(fileSnap);
    const downloadUrl =
      link.permission === 'download' && file.storagePath
        ? await createSignedDownloadUrl(file.storagePath, file.name)
        : null;

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Shared file accessed.',
      data: {
        itemType: 'file',
        permission: link.permission,
        file,
        downloadUrl,
      },
    });
  }

  const folderSnap = await foldersCollection().doc(link.itemId).get();
  if (!folderSnap.exists || folderSnap.data().trashed) {
    throw new ApiError(404, 'Shared folder is no longer available.');
  }

  const [subfoldersSnap, filesSnap] = await Promise.all([
    foldersCollection().where('parentId', '==', link.itemId).where('trashed', '==', false).get(),
    filesCollection().where('folderId', '==', link.itemId).where('trashed', '==', false).get(),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Shared folder accessed.',
    data: {
      itemType: 'folder',
      permission: link.permission,
      folder: serializeFolder(folderSnap),
      folders: subfoldersSnap.docs.map((d) => serializeFolder(d)),
      files: filesSnap.docs.map((d) => serializeFile(d)),
    },
  });
});

const revokeShareLink = asyncHandler(async (req, res) => {
  await req.resourceRef.update({ isRevoked: true });

  await logActivity({
    userId: req.user.uid,
    action: 'revoke_share',
    targetType: 'share',
    targetId: req.resource.id,
    targetName: req.resource.token,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Share link revoked.',
    data: null,
  });
});

module.exports = {
  createShareLink,
  listMyShareLinks,
  accessSharedItem,
  revokeShareLink,
};
