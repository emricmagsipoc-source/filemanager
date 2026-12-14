const express = require('express');
const { updateProfile, deleteAccount } = require('../controllers/userController');
const { findDirectoryUser } = require('../controllers/accountDataController');
const deviceRoutes = require('./deviceRoutes');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/directory/:docId', findDirectoryUser);
router.use('/devices', deviceRoutes);
router.patch('/profile', updateProfile);
router.delete('/account', deleteAccount);

module.exports = router;
