const express = require('express');
const { uploadContent, downloadContent } = require('../controllers/contentController');
const { filesCollection } = require('../models/File');
const {
  getUploadUrl,
  getReplacementUploadUrl,
  updateFileContent,
  registerFile,
  listFiles,
  getFileById,
  getDownloadUrl,
  renameFile,
  moveFile,
  toggleStarFile,
  trashFile,
} = require('../controllers/fileController');
const { protect } = require('../middleware/authMiddleware');
const { checkStorageQuota } = require('../middleware/quotaMiddleware');
const { verifyOwnership } = require('../middleware/ownershipMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  validateUploadRequest,
  validateRenameFile,
  validateMoveFile,
  validateStarFile,
} = require('../validators/fileValidator');

const router = express.Router();

router.put('/content', uploadContent);
router.get('/content', downloadContent);
router.use(protect);

router.get('/', listFiles);
router.post('/upload-url', validate(validateUploadRequest), checkStorageQuota, getUploadUrl);
router.post('/register', validate(validateUploadRequest), checkStorageQuota, registerFile);
router.post(
  '/:id/content-url',
  verifyOwnership(filesCollection, 'id', 'File'),
  validate(validateUploadRequest),
  getReplacementUploadUrl
);
router.patch(
  '/:id/content',
  verifyOwnership(filesCollection, 'id', 'File'),
  updateFileContent
);

router.get('/:id', verifyOwnership(filesCollection, 'id', 'File'), getFileById);
router.get('/:id/download', verifyOwnership(filesCollection, 'id', 'File'), getDownloadUrl);
router.patch(
  '/:id/rename',
  verifyOwnership(filesCollection, 'id', 'File'),
  validate(validateRenameFile),
  renameFile
);
router.patch(
  '/:id/move',
  verifyOwnership(filesCollection, 'id', 'File'),
  validate(validateMoveFile),
  moveFile
);
router.patch(
  '/:id/star',
  verifyOwnership(filesCollection, 'id', 'File'),
  validate(validateStarFile),
  toggleStarFile
);
router.delete('/:id', verifyOwnership(filesCollection, 'id', 'File'), trashFile);

module.exports = router;
