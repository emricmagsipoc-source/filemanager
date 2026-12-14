const { db } = require('../config/mongo');

const COLLECTION = 'shareLinks';

function shareLinksCollection() {
  return db.collection(COLLECTION);
}

function buildShareLinkDoc({
  token,
  itemType,
  itemId,
  owner,
  permission = 'download',
  expiresAt = null,
} = {}) {
  const now = Date.now();
  return {
    token,
    itemType,
    itemId,
    owner,
    permission: permission === 'view' ? 'view' : 'download',
    expiresAt: expiresAt || null,
    accessCount: 0,
    isRevoked: false,
    createdAt: now,
  };
}

function serializeShareLink(docSnap) {
  if (!docSnap || !docSnap.exists) return null;
  return { id: docSnap.id, ...docSnap.data() };
}

module.exports = {
  COLLECTION,
  shareLinksCollection,
  buildShareLinkDoc,
  serializeShareLink,
};
