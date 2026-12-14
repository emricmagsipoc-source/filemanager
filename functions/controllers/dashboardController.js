const { filesCollection, serializeFile } = require('../models/File');
const { foldersCollection, serializeFolder } = require('../models/Folder');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');

const getDashboardStats = asyncHandler(async (req, res) => {
  const uid = req.user.uid;

  const [filesSnap, foldersSnap] = await Promise.all([
    filesCollection().where('owner', '==', uid).get(),
    foldersCollection().where('owner', '==', uid).get(),
  ]);

  const allFiles = filesSnap.docs.map((d) => serializeFile(d));
  const allFolders = foldersSnap.docs.map((d) => serializeFolder(d));

  const activeFiles = allFiles.filter((f) => !f.trashed);
  const activeFolders = allFolders.filter((f) => !f.trashed);

  const starredCount =
    activeFiles.filter((f) => f.starred).length +
    activeFolders.filter((f) => f.starred).length;

  const trashedCount =
    allFiles.filter((f) => f.trashed).length +
    allFolders.filter((f) => f.trashed).length;

  const recentFiles = [...activeFiles]
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 8);

  const byCategory = {};
  activeFiles.forEach((f) => {
    const cat = f.category || 'other';
    if (!byCategory[cat]) byCategory[cat] = { category: cat, count: 0, bytes: 0 };
    byCategory[cat].count += 1;
    byCategory[cat].bytes += Number(f.size) || 0;
  });

  const categoryBreakdown = Object.values(byCategory).sort((a, b) => b.bytes - a.bytes);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dashboard stats fetched.',
    data: {
      totalFiles: activeFiles.length,
      totalFolders: activeFolders.length,
      starredCount,
      trashedCount,
      storageUsed: req.user.storageUsed,
      storageQuota: req.user.storageQuota,
      recentFiles,
      categoryBreakdown,
    },
  });
});

module.exports = { getDashboardStats };
