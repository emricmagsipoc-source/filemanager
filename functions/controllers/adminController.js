const bcrypt = require('bcryptjs');
const { usersCollection, serializeUser, syncUserDirectoryEntry } = require('../models/User');
const { filesCollection, serializeFile } = require('../models/File');
const { foldersCollection, serializeFolder } = require('../models/Folder');
const { shareLinksCollection } = require('../models/ShareLink');
const { activityLogsCollection } = require('../models/ActivityLog');
const { recalculateUserStorage } = require('../services/quotaService');
const { logActivity } = require('../services/activityService');
const { createSignedDownloadUrl, deleteManyStorageObjects } = require('../services/storageService');
const { batchDeleteDocs } = require('../services/trashService');
const { db } = require('../config/mongo');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');

const getAdminOverview = asyncHandler(async (_req, res) => {
  const [usersSnap, filesSnap, foldersSnap, linksSnap] = await Promise.all([
    usersCollection().get(),
    filesCollection().get(),
    foldersCollection().get(),
    shareLinksCollection().where('isRevoked', '==', false).get(),
  ]);

  let totalStorageUsed = 0;
  let adminCount = 0;
  usersSnap.forEach((doc) => {
    const data = doc.data();
    totalStorageUsed += Number(data.storageUsed) || 0;
    if (data.role === 'admin') adminCount += 1;
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Admin overview fetched.',
    data: {
      totalUsers: usersSnap.size,
      adminCount,
      totalFiles: filesSnap.size,
      totalFolders: foldersSnap.size,
      activeShareLinks: linksSnap.size,
      totalStorageUsed,
    },
  });
});

const listUsers = asyncHandler(async (_req, res) => {
  const snap = await usersCollection().get();
  const users = snap.docs
    .map((d) => serializeUser(d))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Users fetched.',
    data: { users },
  });
});

const updateUserAccess = asyncHandler(async (req, res) => {
  const targetUid = req.params.uid;
  const userRef = usersCollection().doc(targetUid);
  const snap = await userRef.get();

  if (!snap.exists) {
    throw new ApiError(404, 'User not found.');
  }

  const updates = { updatedAt: Date.now() };
  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (name.length < 2 || name.length > 80) throw new ApiError(400, 'Name must be between 2 and 80 characters.');
    updates.name = name;
  }

  if (req.body.email !== undefined) {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Enter a valid email address.');
    const duplicate = await usersCollection().where('email', '==', email).limit(1).get();
    if (duplicate.docs.some((doc) => doc.id !== targetUid)) throw new ApiError(409, 'An account with this email already exists.');
    updates.email = email;
  }

  if (req.body.newPassword !== undefined && String(req.body.newPassword)) {
    const password = String(req.body.newPassword);
    if (password.length < 6 || password.length > 128) throw new ApiError(400, 'Password must be between 6 and 128 characters.');
    updates.passwordHash = await bcrypt.hash(password, 12);
  }
  if (req.body.role !== undefined) {
    if (!['admin', 'user'].includes(req.body.role)) {
      throw new ApiError(400, 'Role must be "admin" or "user".');
    }
    if (targetUid === req.user.uid && req.body.role !== 'admin') {
      throw new ApiError(400, 'Cannot revoke your own Self-Admin privileges.');
    }
    updates.role = req.body.role;
  }

  if (req.body.storageQuota !== undefined) {
    const quota = Number(req.body.storageQuota);
    if (!Number.isFinite(quota) || quota < 0) {
      throw new ApiError(400, 'storageQuota must be a positive number.');
    }
    updates.storageQuota = quota;
  }

  await userRef.update(updates);
  const updatedSnap = await userRef.get();
  await syncUserDirectoryEntry(updatedSnap.data());
  const activityDetails = { ...updates };
  delete activityDetails.passwordHash;

  await logActivity({
    userId: req.user.uid,
    action: 'update_profile',
    targetType: 'user',
    targetId: targetUid,
    targetName: updatedSnap.data()?.email || targetUid,
    details: activityDetails,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'User access updated.',
    data: { user: serializeUser(updatedSnap) },
  });
});

const getSystemActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const snap = await activityLogsCollection()
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();

  const logs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'System activity logs fetched.',
    data: { logs },
  });
});

const recalculateAllQuotas = asyncHandler(async (_req, res) => {
  const usersSnap = await usersCollection().get();
  const results = [];

  for (const doc of usersSnap.docs) {
    const used = await recalculateUserStorage(doc.id);
    results.push({ uid: doc.id, storageUsed: used });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Storage quotas recalculated across all accounts.',
    data: { results },
  });
});

const listFiles = asyncHandler(async (_req, res) => {
  const [filesSnap, foldersSnap] = await Promise.all([filesCollection().get(), foldersCollection().get()]);
  return sendSuccess(res, {
    message: 'Workspace files fetched.',
    data: {
      files: filesSnap.docs.map((doc) => ({ ...serializeFile(doc), type: 'file' })),
      folders: foldersSnap.docs.map((doc) => ({ ...serializeFolder(doc), type: 'folder' })),
    },
  });
});

const getFileDownloadUrl = asyncHandler(async (req, res) => {
  const snap = await filesCollection().doc(req.params.id).get();
  if (!snap.exists) throw new ApiError(404, 'File not found.');
  const file = serializeFile(snap);
  const downloadUrl = await createSignedDownloadUrl(file.storagePath, file.name);
  return sendSuccess(res, { message: 'File download URL generated.', data: { downloadUrl, file } });
});

const listShareLinks = asyncHandler(async (_req, res) => {
  const snap = await shareLinksCollection().get();
  const links = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return sendSuccess(res, { message: 'Share links fetched.', data: { links } });
});

const revokeShareLink = asyncHandler(async (req, res) => {
  const ref = shareLinksCollection().doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'Share link not found.');
  await ref.update({ isRevoked: true, updatedAt: Date.now() });
  return sendSuccess(res, { message: 'Share link revoked.', data: { id: req.params.id } });
});

const deleteUser = asyncHandler(async (req, res) => {
  const uid = req.params.uid;
  if (uid === req.user.uid) throw new ApiError(400, 'You cannot delete your own admin account.');
  const userRef = usersCollection().doc(uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) throw new ApiError(404, 'User not found.');
  if (userSnap.data().role === 'admin') throw new ApiError(400, 'Admin accounts cannot be deleted here.');

  const [filesSnap, foldersSnap, sharesSnap, ownerJoinsSnap, memberJoinsSnap, requestsSnap, devicesSnap, directorySnap] = await Promise.all([
    filesCollection().where('owner', '==', uid).get(),
    foldersCollection().where('owner', '==', uid).get(),
    shareLinksCollection().where('owner', '==', uid).get(),
    db.collection('vaultJoins').where('ownerUid', '==', uid).get(),
    db.collection('vaultJoins').where('memberUid', '==', uid).get(),
    db.collection('userRequests').where('userUid', '==', uid).get(),
    db.collection('deviceSessions').where('userUid', '==', uid).get(),
    db.collection('userDirectory').doc(uid).get(),
  ]);
  await deleteManyStorageObjects(filesSnap.docs.map((doc) => doc.data().storagePath).filter(Boolean));
  await Promise.all([
    batchDeleteDocs(filesSnap.docs.map((doc) => doc.ref)),
    batchDeleteDocs(foldersSnap.docs.map((doc) => doc.ref)),
    batchDeleteDocs(sharesSnap.docs.map((doc) => doc.ref)),
    batchDeleteDocs(ownerJoinsSnap.docs.map((doc) => doc.ref)),
    batchDeleteDocs(memberJoinsSnap.docs.map((doc) => doc.ref)),
    batchDeleteDocs(requestsSnap.docs.map((doc) => doc.ref)),
    batchDeleteDocs(devicesSnap.docs.map((doc) => doc.ref)),
    directorySnap.exists ? db.collection('userDirectory').doc(uid).delete() : Promise.resolve(),
    userRef.delete(),
  ]);

  return sendSuccess(res, { message: 'User and associated data deleted.', data: { uid } });
});

module.exports = {
  getAdminOverview,
  listUsers,
  updateUserAccess,
  getSystemActivity,
  recalculateAllQuotas,
  listFiles,
  getFileDownloadUrl,
  listShareLinks,
  revokeShareLink,
  deleteUser,
};
