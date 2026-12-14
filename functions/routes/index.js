const express = require('express');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const fileRoutes = require('./fileRoutes');
const folderRoutes = require('./folderRoutes');
const trashRoutes = require('./trashRoutes');
const shareRoutes = require('./shareRoutes');
const searchRoutes = require('./searchRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const activityRoutes = require('./activityRoutes');
const adminRoutes = require('./adminRoutes');
const vaultJoinRoutes = require('./vaultJoinRoutes');
const adminRequestRoutes = require('./adminRequestRoutes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'DocuCore MongoDB API is healthy.',
    data: {
      provider: 'mongodb',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/vault-joins', vaultJoinRoutes);
router.use('/admin-requests', adminRequestRoutes);
router.use('/files', fileRoutes);
router.use('/folders', folderRoutes);
router.use('/trash', trashRoutes);
router.use('/share', shareRoutes);
router.use('/search', searchRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/activity', activityRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
