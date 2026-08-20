require('dotenv').config();

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const nodeEnvironment = process.env.NODE_ENV || 'development';
const configuredJwtSecret = process.env.JWT_SECRET;
if (nodeEnvironment === 'production' && !configuredJwtSecret) {
  throw new Error('JWT_SECRET must be configured in production');
}

const config = Object.freeze({
  nodeEnvironment,
  port: positiveInteger(process.env.PORT, 3000),
  jwtSecret: configuredJwtSecret || 'development-only-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  newsApiKey: process.env.NEWS_API_KEY || '',
  newsApiBaseUrl: (process.env.NEWS_API_BASE_URL || 'https://newsapi.org/v2').replace(/\/$/, ''),
  newsRequestTimeoutMs: positiveInteger(process.env.NEWS_REQUEST_TIMEOUT_MS, 5000),
  cacheTtlMs: positiveInteger(process.env.CACHE_TTL_MS, 300000),
});

module.exports = { config };
