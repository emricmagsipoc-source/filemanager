const express = require('express');
const { searchItems } = require('../controllers/searchController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/', searchItems);

module.exports = router;
