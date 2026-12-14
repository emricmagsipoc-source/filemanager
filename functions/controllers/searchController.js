const { filesCollection, serializeFile } = require('../models/File');
const { foldersCollection, serializeFolder } = require('../models/Folder');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');

const searchItems = asyncHandler(async (req, res) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const { category, starred } = req.query;

  const [filesSnap, foldersSnap] = await Promise.all([
    filesCollection().where('owner', '==', req.user.uid).where('trashed', '==', false).get(),
    category
      ? Promise.resolve({ docs: [] })
      : foldersCollection().where('owner', '==', req.user.uid).where('trashed', '==', false).get(),
  ]);

  let files = filesSnap.docs.map((d) => serializeFile(d));
  let folders = foldersSnap.docs.map((d) => serializeFolder(d));

  if (rawQuery) {
    files = files.filter((f) => f.name.toLowerCase().includes(rawQuery));
    folders = folders.filter((f) => f.name.toLowerCase().includes(rawQuery));
  }

  if (category) {
    files = files.filter((f) => f.category === category);
  }

  if (starred === 'true') {
    files = files.filter((f) => f.starred);
    folders = folders.filter((f) => f.starred);
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Search results fetched.',
    data: {
      query: rawQuery,
      folders,
      files,
      total: folders.length + files.length,
    },
  });
});

module.exports = { searchItems };
