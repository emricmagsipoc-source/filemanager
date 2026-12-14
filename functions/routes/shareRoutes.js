const express = require('express');
const { shareLinksCollection } = require('../models/ShareLink');
const {
  createShareLink,
  listMyShareLinks,
  accessSharedItem,
  revokeShareLink,
} = require('../controllers/shareController');
const { protect } = require('../middleware/authMiddleware');
const { strictRateLimiter } = require('../middleware/rateLimiter');
const { verifyOwnership } = require('../middleware/ownershipMiddleware');

const router = express.Router();

// Public endpoint to open a share link (strict rate limiting against token enumeration)
router.get('/public/:token', strictRateLimiter, accessSharedItem);

// Protected share management endpoints
router.use(protect);
router.get('/', listMyShareLinks);
router.post('/', createShareLink);
router.delete('/:id', verifyOwnership(shareLinksCollection, 'id', 'ShareLink'), revokeShareLink);

module.exports = router;
