'use strict';
require('dotenv').config();

/**
 * Central place for environment configuration.
 * Reading process.env in one file means the rest of the app never
 * touches it directly, and we can fail fast on missing values.
 */
const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Number of reverse proxies in front of the API (Render/Heroku/nginx = 1). Needed so rate
  // limiting sees each visitor's real IP instead of the proxy's. Leave 0 when not behind one.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
};

/** "a.com, b.com ," -> ['a.com','b.com']. Trimmed so a stray space cannot silently break CORS. */
env.clientOrigins = env.clientOrigin.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);

env.isProd = env.nodeEnv === 'production';

/**
 * Called once at startup (not on import, so tests can import the app freely).
 * The API cannot work safely without a database and a strong JWT secret, so refuse to start.
 */
function assertRequiredEnv() {
  const missing = [];
  if (!env.jwtSecret) missing.push('JWT_SECRET');
  if (!env.mongoUri) missing.push('MONGODB_URI');
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters (see backend/.env.example for how to generate one)');
  }
  if (env.clientOrigins.includes('*')) {
    throw new Error('CLIENT_ORIGIN must list exact origins, not "*"');
  }
  if (env.isProd && env.clientOrigins.every((o) => o.includes('localhost'))) {
    console.warn('[config] CLIENT_ORIGIN still points at localhost in production. Set it to your deployed frontend URL.');
  }
}

module.exports = { env, assertRequiredEnv };
