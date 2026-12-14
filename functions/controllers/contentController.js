const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');
const { getBucket, verifyContentToken } = require('../services/storageService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const uploadContent = asyncHandler(async (req, res) => {
  const tokenData =
    verifyContentToken(req.query.token, '', 'upload') ||
    verifyContentToken(req.query.token, '', 'replace');
  if (!tokenData) throw new ApiError(401, 'Upload link is invalid or expired.');
  const storagePath = tokenData.storagePath;
  const bucket = getBucket();
  const oldFile = await bucket.find({ _id: storagePath }).toArray();
  if (oldFile.length) await bucket.delete(storagePath);

  const uploadStream = bucket.openUploadStreamWithId(storagePath, storagePath.split('/').pop(), {
    contentType: tokenData.contentType || 'application/octet-stream',
    metadata: {
      owner: tokenData.owner,
      storagePath,
      mimeType: tokenData.contentType || 'application/octet-stream',
    },
  });
  let receivedBytes = 0;
  const sizeGuard = new Transform({
    transform(chunk, _encoding, callback) {
      receivedBytes += chunk.length;
      if (Number.isFinite(tokenData.maxSize) && receivedBytes > tokenData.maxSize) {
        callback(new ApiError(413, 'Uploaded file exceeds the approved size.'));
        return;
      }
      callback(null, chunk);
    },
  });

  try {
    await pipeline(req, sizeGuard, uploadStream);
  } catch (error) {
    await bucket.delete(storagePath).catch(() => {});
    throw error;
  }
  return res.status(201).json({ success: true, message: 'File content uploaded.' });
});

const downloadContent = asyncHandler(async (req, res) => {
  const tokenData = verifyContentToken(req.query.token, '', 'download');
  if (!tokenData) throw new ApiError(401, 'Download link is invalid or expired.');
  const bucket = getBucket();
  const [file] = await bucket.find({ _id: tokenData.storagePath }).limit(1).toArray();
  if (!file) throw new ApiError(404, 'File content was not found.');

  res.setHeader('Content-Type', file.contentType || 'application/octet-stream');
  res.setHeader('Content-Length', file.length);
  if (tokenData.downloadName) {
    const safeName = String(tokenData.downloadName).replace(/[\r\n"\\]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(safeName)}"`);
  }
  await pipeline(bucket.openDownloadStream(tokenData.storagePath), res);
});

module.exports = { uploadContent, downloadContent };
