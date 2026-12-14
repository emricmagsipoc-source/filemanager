const { db } = require('../config/mongo');

const COLLECTION = 'folders';

function foldersCollection() {
  return db.collection(COLLECTION);
}

function buildFolderDoc({ name, parentId = null, owner } = {}) {
  const now = Date.now();
  return {
    name,
    parentId: parentId || null,
    owner,
    starred: false,
    trashed: false,
    trashedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function serializeFolder(docSnap) {
  if (!docSnap || !docSnap.exists) return null;
  return { id: docSnap.id, ...docSnap.data() };
}

module.exports = {
  COLLECTION,
  foldersCollection,
  buildFolderDoc,
  serializeFolder,
};
