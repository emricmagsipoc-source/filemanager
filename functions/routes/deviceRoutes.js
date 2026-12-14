const express = require('express');
const { checkDevice, registerDevice, markDeviceOffline } = require('../controllers/accountDataController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);
router.get('/:deviceId', checkDevice);
router.put('/:deviceId', registerDevice);
router.patch('/:deviceId/offline', markDeviceOffline);

module.exports = router;
