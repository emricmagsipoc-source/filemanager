const { usersCollection, serializeUser } = require('../models/User');
const { filesCollection } = require('../models/File');
const { foldersCollection } = require('../models/Folder');
const { shareLinksCollection } = require('../models/ShareLink');
const { activityLogsCollection } = require('../models/ActivityLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');
const { deleteManyStorageObjects } = require('../services/storageService');
const { batchDeleteDocs } = require('../services/trashService');
const { logActivity } = require('../services/activityService');

const updateProfile = asyncHandler(async (req, res) => {
  const uid = req.user.uid;
  const updates = { updatedAt: Date.now() };

  if (typeof req.body.name === 'string') {
    const trimmed = req.body.name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      throw new ApiError(400, 'Name must be between 2 and 80 characters.');
    }
    updates.name = trimmed;
  }

  if (typeof req.body.photoURL === 'string') {
    updates.photoURL = req.body.photoURL.trim();
  }

  await usersCollection().doc(uid).update(updates);
  const updatedSnap = await usersCollection().doc(uid).get();

  await logActivity({
    userId: uid,
    action: 'update_profile',
    targetType: 'user',
    targetId: uid,
    targetName: updatedSnap.data()?.email || '',
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile updated successfully.',
    data: { user: serializeUser(updatedSnap) },
  });
});

const deleteAccount = asyncHandler(async (req, res) => {
  const uid = req.user.uid;

  const [filesSnap, foldersSnap, linksSnap, logsSnap] = await Promise.all([
    filesCollection().where('owner', '==', uid).get(),
    foldersCollection().where('owner', '==', uid).get(),
    shareLinksCollection().where('owner', '==', uid).get(),
    activityLogsCollection().where('userId', '==', uid).get(),
  ]);

  const storagePaths = filesSnap.docs.map((d) => d.data().storagePath).filter(Boolean);
  await deleteManyStorageObjects(storagePaths);

  await Promise.all([
    batchDeleteDocs(filesSnap.docs.map((d) => d.ref)),
    batchDeleteDocs(foldersSnap.docs.map((d) => d.ref)),
    batchDeleteDocs(linksSnap.docs.map((d) => d.ref)),
    batchDeleteDocs(logsSnap.docs.map((d) => d.ref)),
    usersCollection().doc(uid).delete(),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Account and associated data deleted permanently.',
    data: null,
  });
});

module.exports = { updateProfile, deleteAccount };
