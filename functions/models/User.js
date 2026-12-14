const { db } = require('../config/mongo');
const { env } = require('../config/env');

const COLLECTION = 'users';
const ADMIN_DOC_ID = 'DOC-00000';
const USER_ID_COUNTER_COLLECTION = 'meta';
const USER_ID_COUNTER_DOC = 'userIdSequence';

function usersCollection() {
  return db.collection(COLLECTION);
}

function formatUserDocId(sequence) {
  const value = Math.max(0, Math.floor(Number(sequence) || 0));
  return `DOC-${String(value).padStart(5, '0')}`;
}

async function allocateUserDocId({ isAdmin = false } = {}) {
  if (isAdmin) return ADMIN_DOC_ID;

  const counterRef = db.collection(USER_ID_COUNTER_COLLECTION).doc(USER_ID_COUNTER_DOC);
  try {
    const next = await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(counterRef);
      const current = snap.exists ? Number(snap.data().lastNumber) || 0 : 0;
      const value = Math.max(current, 0) + 1;
      await transaction.set(
        counterRef,
        { lastNumber: value, updatedAt: Date.now() },
        { merge: true }
      );
      return value;
    });
    return formatUserDocId(next);
  } catch {
    // Fallback keeps IDs well-formed even if the counter transaction fails.
    return formatUserDocId(Math.floor(Date.now() / 1000) % 100000);
  }
}

function buildUserDoc({
  uid,
  name = '',
  email = '',
  photoURL = '',
  storageQuota = env.defaultStorageQuota,
  storageUsed = 0,
  role = 'user',
  docId = '',
} = {}) {
  const now = Date.now();
  return {
    uid,
    docId: docId || '',
    name: String(name || email.split('@')[0] || 'User').trim(),
    email: String(email || '').trim().toLowerCase(),
    photoURL: String(photoURL || ''),
    storageQuota: Number(storageQuota) || env.defaultStorageQuota,
    storageUsed: Math.max(0, Number(storageUsed) || 0),
    role: role === 'admin' ? 'admin' : 'user',
    createdAt: now,
    updatedAt: now,
  };
}

function serializeUser(docSnap) {
  if (!docSnap || !docSnap.exists) return null;
  const { passwordHash, ...user } = docSnap.data();
  return { id: docSnap.id, ...user };
}

async function syncUserDirectoryEntry(profile = {}) {
  if (!profile.uid || !profile.docId) return;
  try {
    await db.collection('userDirectory').doc(profile.uid).set(
      {
        uid: profile.uid,
        docId: profile.docId,
        name: profile.name || '',
        email: profile.email || '',
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  } catch {
    // Directory sync is best-effort
  }
}

module.exports = {
  COLLECTION,
  ADMIN_DOC_ID,
  usersCollection,
  buildUserDoc,
  allocateUserDocId,
  formatUserDocId,
  serializeUser,
  syncUserDirectoryEntry,
};
