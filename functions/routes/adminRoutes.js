const express = require('express');
const {
  getAdminOverview,
  listUsers,
  updateUserAccess,
  getSystemActivity,
  recalculateAllQuotas,
  listFiles,
  getFileDownloadUrl,
  listShareLinks,
  revokeShareLink,
  deleteUser,
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const {
  listAllAdminRequests,
  updateAdminRequest,
  listDevices,
  updateDevice,
  deleteDevice,
  listAllVaultJoins,
  deleteVaultJoin,
} = require('../controllers/accountDataController');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/overview', getAdminOverview);
router.get('/users', listUsers);
router.patch('/users/:uid', updateUserAccess);
router.delete('/users/:uid', deleteUser);
router.get('/files', listFiles);
router.get('/files/:id/download', getFileDownloadUrl);
router.get('/shares', listShareLinks);
router.delete('/shares/:id', revokeShareLink);
router.get('/activity', getSystemActivity);
router.post('/recalculate-quotas', recalculateAllQuotas);
router.get('/requests', listAllAdminRequests);
router.patch('/requests/:id', updateAdminRequest);
router.get('/devices', listDevices);
router.patch('/devices/:deviceId', updateDevice);
router.delete('/devices/:deviceId', deleteDevice);
router.get('/vault-joins', listAllVaultJoins);
router.delete('/vault-joins/:id', deleteVaultJoin);

module.exports = router;
