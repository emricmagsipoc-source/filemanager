const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function verifyOwnership(getCollection, paramName = 'id', resourceName = 'Resource') {
  return asyncHandler(async (req, _res, next) => {
    const resourceId = req.params[paramName];
    if (!resourceId || typeof resourceId !== 'string') {
      throw new ApiError(400, `Invalid ${resourceName.toLowerCase()} ID.`);
    }

    const docRef = getCollection().doc(resourceId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      throw new ApiError(404, `${resourceName} not found.`);
    }

    const data = docSnap.data();
    if (data.owner !== req.user.uid) {
      throw new ApiError(
        403,
        `You do not have permission to access this ${resourceName.toLowerCase()}.`
      );
    }

    req.resource = { id: docSnap.id, ...data };
    req.resourceRef = docRef;
    next();
  });
}

module.exports = { verifyOwnership };
