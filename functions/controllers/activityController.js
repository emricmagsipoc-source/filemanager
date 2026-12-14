const { activityLogsCollection } = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/responseFormatter');

const getActivityLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));

  const snap = await activityLogsCollection()
    .where('userId', '==', req.user.uid)
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();

  const logs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Activity history fetched.',
    data: { logs },
  });
});

module.exports = { getActivityLogs };
