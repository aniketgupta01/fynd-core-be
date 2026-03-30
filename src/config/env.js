'use strict';

const { cleanEnv, str, port, num, bool } = require('envalid');

/**
 * Validates and exports all environment variables.
 * Fails fast on startup if any required variable is missing.
 */
const env = cleanEnv(process.env, {
  NODE_ENV: str({ choices: ['development', 'test', 'production'], default: 'development' }),
  PORT: port({ default: 3000 }),
  API_VERSION: str({ default: 'v1' }),

  // MongoDB
  MONGO_URI: str(),
  MONGO_MAX_POOL_SIZE: num({ default: 10 }),
  MONGO_SERVER_SELECTION_TIMEOUT_MS: num({ default: 5000 }),
  MONGO_CONNECT_TIMEOUT_MS: num({ default: 10000 }),

  // Redis
  REDIS_HOST: str({ default: '127.0.0.1' }),
  REDIS_PORT: port({ default: 6379 }),
  REDIS_PASSWORD: str({ default: '' }),
  REDIS_DB: num({ default: 0 }),
  REDIS_KEY_PREFIX: str({ default: 'fynd:' }),
  REDIS_CONNECT_TIMEOUT: num({ default: 5000 }),

  // JWT
  JWT_ACCESS_SECRET: str(),
  JWT_REFRESH_SECRET: str(),
  JWT_ACCESS_EXPIRES_IN: str({ default: '15m' }),
  JWT_REFRESH_EXPIRES_IN: str({ default: '7d' }),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: num({ default: 900000 }),
  RATE_LIMIT_MAX: num({ default: 100 }),
  AUTH_RATE_LIMIT_MAX: num({ default: 10 }),

  // BFS / Graph
  BFS_MAX_DEPTH: num({ default: 2 }),
  RECOMMENDATION_LIMIT: num({ default: 20 }),
  RECOMMENDATION_CACHE_TTL: num({ default: 300 }),
  MUTUAL_CACHE_TTL: num({ default: 600 }),
  FEED_CACHE_TTL: num({ default: 120 }),
  PROFILE_CACHE_TTL: num({ default: 300 }),
});

module.exports = env;
