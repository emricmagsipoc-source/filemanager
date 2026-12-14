const express = require('express');
const {
  listTrash,
  restoreItem,
  deleteForever,
  emptyTrash,
} = require('../controllers/trashController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', listTrash);
router.post('/restore/:type/:id', restoreItem);
router.delete('/empty', emptyTrash);
router.delete('/:type/:id', deleteForever);

module.exports = router;
