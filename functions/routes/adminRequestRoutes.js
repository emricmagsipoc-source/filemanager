const express = require('express');
const { createAdminRequest, listUserAdminRequests } = require('../controllers/accountDataController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);
router.get('/', listUserAdminRequests);
router.post('/', createAdminRequest);

module.exports = router;
