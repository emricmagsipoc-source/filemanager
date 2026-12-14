const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { usersCollection } = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new ApiError(401, 'Not authorized. Access token missing.');
  if (!env.jwtSecret) throw new ApiError(500, 'Authentication is not configured on this server.');

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Not authorized. Access token is invalid or expired.');
  }

  const userSnap = await usersCollection().doc(decoded.uid).get();
  if (!userSnap.exists) throw new ApiError(401, 'Not authorized. Account not found.');
  const userData = userSnap.data();
  if (userData.disabled) throw new ApiError(403, 'This account has been disabled.');

  const { passwordHash, ...safeUser } = userData;
  req.user = { id: decoded.uid, uid: decoded.uid, ...safeUser };
  next();
});

module.exports = { protect };
