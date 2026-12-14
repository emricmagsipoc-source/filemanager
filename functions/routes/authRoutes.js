const express = require('express');
const { register, login, ensureProfile, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { strictRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/register', strictRateLimiter, register);
router.post('/login', strictRateLimiter, login);

router.use(protect);
router.post('/profile', ensureProfile);
router.get('/me', getMe);

module.exports = router;
