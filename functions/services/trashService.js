const { db } = require('../config/mongo');
const { filesCollection } = require('../models/File');
const { foldersCollection } = require('../models/Folder');
const { shareLinksCollection } = require('../models/ShareLink');
const { deleteManyStorageObjects, deleteStorageObject } = require('./storageService');
const { recalculateUserStorage } = require('./quotaService');

async function collectDescendantFolderIds(ownerId, rootFolderId) {
  const snapshot = await foldersCollection().where('owner', '==', ownerId).get();
  const childrenByParent = new Map();

  snapshot.forEach((doc) => {
    const parentId = doc.data().parentId || null;
    if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
    childrenByParent.get(parentId).push(doc.id);
  });

  const collected = [];
  const stack = [rootFolderId];
  const seen = new Set();

  while (stack.length > 0) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    collected.push(current);
    const kids = childrenByParent.get(current) || [];
    kids.forEach((k) => stack.push(k));
  }

  return collected;
}

async function batchUpdateDocs(docRefs, updatePayload) {
  const chunkSize = 400;
  for (let i = 0; i < docRefs.length; i += chunkSize) {
    const batch = db.batch();
    docRefs.slice(i, i + chunkSize).forEach((ref) => batch.update(ref, updatePayload));
    await batch.commit();
  }
}

async function batchDeleteDocs(docRefs) {
  const chunkSize = 400;
  for (let i = 0; i < docRefs.length; i += chunkSize) {
    const batch = db.batch();
    docRefs.slice(i, i + chunkSize).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

async function trashFolderTree(ownerId, folderId) {
  const folderIds = await collectDescendantFolderIds(ownerId, folderId);
  const now = Date.now();
  const folderSet = new Set(folderIds);

  const filesSnap = await filesCollection().where('owner', '==', ownerId).get();
  const folderRefs = folderIds.map((id) => foldersCollection().doc(id));
  const fileRefs = [];

  filesSnap.forEach((doc) => {
    if (folderSet.has(doc.data().folderId)) {
      fileRefs.push(doc.ref);
    }
  });

  await Promise.all([
    batchUpdateDocs(folderRefs, { trashed: true, trashedAt: now, updatedAt: now }),
    batchUpdateDocs(fileRefs, { trashed: true, trashedAt: now, updatedAt: now }),
  ]);

  return folderIds;
}

async function restoreFolderTree(ownerId, folderId, folderData) {
  const folderIds = await collectDescendantFolderIds(ownerId, folderId);
  const folderSet = new Set(folderIds);
  const now = Date.now();

  let nextParent = folderData.parentId || null;
  if (nextParent) {
    const parentSnap = await foldersCollection().doc(nextParent).get();
    if (!parentSnap.exists || parentSnap.data().trashed) {
      nextParent = null;
    }
  }

  await foldersCollection().doc(folderId).update({
    trashed: false,
    trashedAt: null,
    parentId: nextParent,
    updatedAt: now,
  });

  const childFolderRefs = folderIds.slice(1).map((id) => foldersCollection().doc(id));
  const filesSnap = await filesCollection().where('owner', '==', ownerId).get();
  const fileRefs = [];
  filesSnap.forEach((doc) => {
    if (folderSet.has(doc.data().folderId)) {
      fileRefs.push(doc.ref);
    }
  });

  await Promise.all([
    batchUpdateDocs(childFolderRefs, { trashed: false, trashedAt: null, updatedAt: now }),
    batchUpdateDocs(fileRefs, { trashed: false, trashedAt: null, updatedAt: now }),
  ]);

  return folderIds;
}

async function permanentlyDeleteFile(fileDoc) {
  await deleteStorageObject(fileDoc.storagePath);

  const linksSnap = await shareLinksCollection().where('itemId', '==', fileDoc.id).get();
  await batchDeleteDocs(linksSnap.docs.map((d) => d.ref));
  await filesCollection().doc(fileDoc.id).delete();

  return recalculateUserStorage(fileDoc.owner);
}

async function permanentlyDeleteFolderTree(ownerId, folderId) {
  const folderIds = await collectDescendantFolderIds(ownerId, folderId);
  const folderSet = new Set(folderIds);

  const filesSnap = await filesCollection().where('owner', '==', ownerId).get();
  const fileDocs = [];
  const storagePaths = [];

  filesSnap.forEach((doc) => {
    const data = doc.data();
    if (folderSet.has(data.folderId)) {
      fileDocs.push(doc.ref);
      if (data.storagePath) storagePaths.push(data.storagePath);
    }
  });

  await deleteManyStorageObjects(storagePaths);

  const folderRefs = folderIds.map((id) => foldersCollection().doc(id));
  await Promise.all([batchDeleteDocs(fileDocs), batchDeleteDocs(folderRefs)]);

  const storageUsed = await recalculateUserStorage(ownerId);
  return {
    deletedFolders: folderRefs.length,
    deletedFiles: fileDocs.length,
    storageUsed,
  };
}

module.exports = {
  collectDescendantFolderIds,
  batchDeleteDocs,
  trashFolderTree,
  restoreFolderTree,
  permanentlyDeleteFile,
  permanentlyDeleteFolderTree,
};
