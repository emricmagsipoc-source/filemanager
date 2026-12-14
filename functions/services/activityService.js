const { activityLogsCollection, buildActivityLogDoc } = require('../models/ActivityLog');

async function logActivity({
  userId,
  action,
  targetType,
  targetId = null,
  targetName = '',
  details = null,
}) {
  try {
    const payload = buildActivityLogDoc({
      userId,
      action,
      targetType,
      targetId,
      targetName,
      details,
    });
    await activityLogsCollection().add(payload);
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('ActivityLog error:', err.message);
    }
  }
}

module.exports = { logActivity };
