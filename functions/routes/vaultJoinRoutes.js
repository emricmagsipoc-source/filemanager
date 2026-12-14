const express = require('express');
const {
  createVaultJoin,
  listUserVaultJoins,
  updateVaultJoinStatus,
  deleteVaultJoin,
} = require('../controllers/accountDataController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);
router.get('/', listUserVaultJoins);
router.post('/', createVaultJoin);
router.patch('/:id/status', updateVaultJoinStatus);
router.delete('/:id', deleteVaultJoin);

module.exports = router;
