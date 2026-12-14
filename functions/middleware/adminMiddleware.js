const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');

function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'Not authorized. Authentication required.'));
  }

  const email = String(req.user.email || '').trim().toLowerCase();
  const isAllowed =
    req.user.role === 'admin' ||
    (email && env.adminEmails.includes(email));

  if (!isAllowed) {
    return next(new ApiError(403, 'Forbidden. Administrator access only.'));
  }

  return next();
}

module.exports = { requireAdmin };
