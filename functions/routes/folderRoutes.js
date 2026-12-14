const express = require('express');
const { foldersCollection } = require('../models/Folder');
const {
  createFolder,
  listFolders,
  getFolderContents,
  renameFolder,
  moveFolder,
  toggleStarFolder,
  trashFolder,
} = require('../controllers/folderController');
const { protect } = require('../middleware/authMiddleware');
const { verifyOwnership } = require('../middleware/ownershipMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  validateCreateFolder,
  validateRenameFolder,
  validateMoveFolder,
} = require('../validators/folderValidator');
const { validateStarFile } = require('../validators/fileValidator');

const router = express.Router();

router.use(protect);

router.get('/', listFolders);
router.post('/', validate(validateCreateFolder), createFolder);
router.get('/root/contents', getFolderContents);
router.get('/:id/contents', getFolderContents);

router.patch(
  '/:id/rename',
  verifyOwnership(foldersCollection, 'id', 'Folder'),
  validate(validateRenameFolder),
  renameFolder
);
router.patch(
  '/:id/move',
  verifyOwnership(foldersCollection, 'id', 'Folder'),
  validate(validateMoveFolder),
  moveFolder
);
router.patch(
  '/:id/star',
  verifyOwnership(foldersCollection, 'id', 'Folder'),
  validate(validateStarFile),
  toggleStarFolder
);
router.delete('/:id', verifyOwnership(foldersCollection, 'id', 'Folder'), trashFolder);

module.exports = router;
