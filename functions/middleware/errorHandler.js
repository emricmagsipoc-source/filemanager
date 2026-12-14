const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');

function errorHandler(err, _req, res, _next) {
  const isUnexpected = !(err instanceof ApiError);
  const statusCode = err.statusCode || 500;
  const message =
    isUnexpected && statusCode >= 500 && env.nodeEnv !== 'development'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (env.nodeEnv === 'development' && statusCode >= 500) {
    console.error(err);
  }

  const payload = {
    success: false,
    message,
  };

  if (err.errors) {
    payload.errors = err.errors;
  }

  if (env.nodeEnv === 'development' && !(err instanceof ApiError)) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = errorHandler;
