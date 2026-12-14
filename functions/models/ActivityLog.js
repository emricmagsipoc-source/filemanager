const { db } = require('../config/mongo');

const COLLECTION = 'activityLogs';

function activityLogsCollection() {
  return db.collection(COLLECTION);
}

function buildActivityLogDoc({
  userId,
  action,
  targetType,
  targetId = null,
  targetName = '',
  details = null,
} = {}) {
  return {
    userId,
    action,
    targetType,
    targetId,
    targetName,
    details,
    createdAt: Date.now(),
  };
}

module.exports = {
  COLLECTION,
  activityLogsCollection,
  buildActivityLogDoc,
};
