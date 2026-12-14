const { assertQuotaAvailable } = require('../services/quotaService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const checkStorageQuota = asyncHandler(async (req, _res, next) => {
  const incomingSize = Number(req.body?.size);
  if (!Number.isFinite(incomingSize) || incomingSize < 0) {
    throw new ApiError(400, 'Valid file size is required for quota verification.');
  }

  await assertQuotaAvailable(req.user, incomingSize);
  next();
});

module.exports = { checkStorageQuota };
