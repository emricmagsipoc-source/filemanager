const { db } = require('../config/mongo');
const { getFileCategory } = require('../utils/fileHelpers');

const COLLECTION = 'files';

function filesCollection() {
  return db.collection(COLLECTION);
}

function buildFileDoc({
  name,
  originalName,
  storagePath,
  size = 0,
  mimeType = 'application/octet-stream',
  owner,
  folderId = null,
} = {}) {
  const now = Date.now();
  return {
    name,
    originalName: originalName || name,
    storagePath,
    size: Math.max(0, Number(size) || 0),
    mimeType,
    category: getFileCategory(mimeType, name),
    owner,
    folderId: folderId || null,
    starred: false,
    trashed: false,
    trashedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function serializeFile(docSnap) {
  if (!docSnap || !docSnap.exists) return null;
  return { id: docSnap.id, ...docSnap.data() };
}

module.exports = {
  COLLECTION,
  filesCollection,
  buildFileDoc,
  serializeFile,
};
