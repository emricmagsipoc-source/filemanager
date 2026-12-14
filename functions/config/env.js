const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || '',
  mongoDatabase: process.env.MONGODB_DATABASE || '',
  jwtSecret: process.env.JWT_SECRET || '',
  publicApiUrl: process.env.PUBLIC_API_URL || '',
  port: parsePositiveInt(process.env.PORT, 4000),
  maxFileSize: parsePositiveInt(process.env.MAX_FILE_SIZE, null),
  defaultStorageQuota: parsePositiveInt(process.env.DEFAULT_STORAGE_QUOTA, 512 * 1024 * 1024),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  allowedOrigins: Array.from(
    new Set(
      [
        ...(process.env.CLIENT_URL || 'http://localhost:3000')
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
        'http://localhost:3000',
        'https://docucore-coral.vercel.app',
      ].filter((o) => o !== '*')
    )
  ),
  trashRetentionDays: parsePositiveInt(process.env.TRASH_RETENTION_DAYS, 30),
  adminEmails: (process.env.ADMIN_EMAILS || 'admin@docucore.web')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  tokenExpiresIn: process.env.TOKEN_EXPIRES_IN || '7d'
};

module.exports = { env };
