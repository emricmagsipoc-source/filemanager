const { FieldValue } = require('../config/mongo');
const { usersCollection } = require('../models/User');
const { filesCollection } = require('../models/File');
const ApiError = require('../utils/ApiError');

async function assertQuotaAvailable(userDoc, incomingBytes) {
  const quota = Number(userDoc.storageQuota) || 0;
  const used = Number(userDoc.storageUsed) || 0;
  if (quota > 0 && used + incomingBytes > quota) {
    throw new ApiError(
      413,
      'Storage quota exceeded. Delete files or empty Trash to free up space.'
    );
  }
}

async function adjustUserStorage(uid, deltaBytes) {
  const userRef = usersCollection().doc(uid);
  const snap = await userRef.get();
  if (!snap.exists) return 0;

  const currentUsed = Number(snap.data().storageUsed) || 0;
  const nextUsed = Math.max(0, currentUsed + Number(deltaBytes || 0));

  await userRef.update({
    storageUsed: nextUsed,
    updatedAt: Date.now(),
  });
  return nextUsed;
}

async function incrementUserStorage(uid, bytes) {
  await usersCollection()
    .doc(uid)
    .update({
      storageUsed: FieldValue.increment(Number(bytes) || 0),
      updatedAt: Date.now(),
    });
}

async function recalculateUserStorage(uid) {
  const snapshot = await filesCollection().where('owner', '==', uid).get();
  let totalBytes = 0;
  snapshot.forEach((doc) => {
    totalBytes += Number(doc.data().size) || 0;
  });

  await usersCollection().doc(uid).update({
    storageUsed: totalBytes,
    updatedAt: Date.now(),
  });
  return totalBytes;
}

module.exports = {
  assertQuotaAvailable,
  adjustUserStorage,
  incrementUserStorage,
  recalculateUserStorage,
};
