const express = require('express');
const cors = require('cors');
const { env } = require('./config/env');
const apiRoutes = require('./routes');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { securityHeaders, firewallGuard } = require('./middleware/securityFirewall');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.clientUrl === '*' || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use((req, res, next) => {
  if (req.path === '/api/files/content') return next();
  return express.json({ limit: '512kb' })(req, res, next);
});
app.use((req, res, next) => {
  if (req.path === '/api/files/content') return next();
  return express.urlencoded({ extended: true, limit: '512kb' })(req, res, next);
});
app.use(firewallGuard);

app.use('/api', apiRateLimiter, apiRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
