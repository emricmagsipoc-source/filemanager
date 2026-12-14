const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { GridFSBucket } = require('mongodb');
const { getDatabase } = require('../config/mongo');
const { env } = require('../config/env');
const { sanitizeFilename } = require('../utils/fileHelpers');

function getBucket() {
  return new GridFSBucket(getDatabase(), { bucketName: 'fileContents' });
}

function buildStoragePath(uid, originalName) {
  const safeName = sanitizeFilename(originalName);
  return `users/${uid}/${crypto.randomBytes(16).toString('hex')}-${safeName}`;
}

function contentUrl(storagePath, action, contentType = 'application/octet-stream', downloadName = '', maxSize = null) {
  if (!env.jwtSecret) throw new Error('JWT_SECRET must be configured before creating file links.');
  const owner = String(storagePath).split('/')[1] || '';
  const token = jwt.sign({ scope: `file:${action}`, storagePath, owner, contentType, downloadName, maxSize }, env.jwtSecret, {
    expiresIn: action === 'upload' ? '15m' : '1h',
  });
  const prefix = env.publicApiUrl ? env.publicApiUrl.replace(/\/$/, '') : '';
  return `${prefix}/api/files/content?token=${encodeURIComponent(token)}`;
}

function verifyContentToken(token, storagePath, action) {
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.scope !== `file:${action}` || (storagePath && payload.storagePath !== storagePath)) return null;
    return payload;
  } catch {
    return null;
  }
}

async function createSignedUploadUrl(storagePath, contentType = 'application/octet-stream', action = 'upload', maxSize = null) {
  return contentUrl(storagePath, action, contentType, '', maxSize);
}

async function createSignedDownloadUrl(storagePath, downloadName = null) {
  return contentUrl(storagePath, 'download', 'application/octet-stream', downloadName || '');
}

async function deleteStorageObject(storagePath) {
  if (!storagePath) return false;
  try {
    await getBucket().delete(String(storagePath));
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT' || /not found/i.test(error?.message || '')) return false;
    throw error;
  }
}

async function deleteManyStorageObjects(paths = []) {
  await Promise.allSettled(paths.map((path) => deleteStorageObject(path)));
}

module.exports = {
  buildStoragePath,
  createSignedUploadUrl,
  createSignedDownloadUrl,
  verifyContentToken,
  getBucket,
  deleteStorageObject,
  deleteManyStorageObjects,
};
