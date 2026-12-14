const ApiError = require('../utils/ApiError');

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const TRAVERSAL_RE = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e%2e|%00|\u0000/i;

function inspectAndSanitizeObject(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return true;
  if (typeof value === 'string') {
    if (value.includes('\u0000')) return false;
    return true;
  }
  if (Array.isArray(value)) {
    return value.every((item) => inspectAndSanitizeObject(item, depth + 1));
  }
  if (typeof value === 'object') {
    const ownKeys = Object.getOwnPropertyNames(value);
    for (const key of ownKeys) {
      if (DANGEROUS_KEYS.has(key)) {
        return false;
      }
      if (!inspectAndSanitizeObject(value[key], depth + 1)) {
        return false;
      }
    }
  }
  return true;
}

function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
  next();
}

function firewallGuard(req, _res, next) {
  const rawTarget = `${req.originalUrl || ''}`;
  if (TRAVERSAL_RE.test(rawTarget)) {
    return next(new ApiError(400, 'Blocked suspicious request path.'));
  }

  if (
    !inspectAndSanitizeObject(req.query) ||
    !inspectAndSanitizeObject(req.params) ||
    !inspectAndSanitizeObject(req.body)
  ) {
    return next(new ApiError(400, 'Blocked malformed or unsafe request payload.'));
  }

  return next();
}

module.exports = { securityHeaders, firewallGuard };
