'use strict';

const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const redisConfig = require('../config/redis');
const env = require('../config/env');
const { HTTP_STATUS } = require('../config/constants');

/**
 * Builds a rate limiter middleware.
 * Uses Redis store when Redis is available; falls back to in-memory otherwise.
 *
 * @param {{ windowMs?: number, max?: number, message?: string }} options
 */
const createLimiter = ({ windowMs, max, message = 'Too many requests, please try again later.' } = {}) => {
  const options = {
    windowMs: windowMs || env.RATE_LIMIT_WINDOW_MS,
    max: max || env.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message,
      code: 'RATE_LIMIT_EXCEEDED',
    },
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    skip: () => env.NODE_ENV === 'test',
  };

  // Attach Redis store if the client is available
  const client = redisConfig.getClient();
  if (client && redisConfig.getStatus()) {
    options.store = new RedisStore({
      sendCommand: (...args) => client.call(...args),
    });
  }

  return rateLimit(options);
};

// ─── Pre-configured limiters ─────────────────────────────────────────────────
const globalLimiter = createLimiter();

const authLimiter = createLimiter({
  max: env.AUTH_RATE_LIMIT_MAX,
  windowMs: 15 * 60 * 1000, // 15 minutes
  message: 'Too many authentication attempts, please try again in 15 minutes.',
});

const graphLimiter = createLimiter({
  max: 200,
  windowMs: 60 * 1000, // 1 minute
  message: 'Graph query rate limit exceeded.',
});

module.exports = { globalLimiter, authLimiter, graphLimiter, createLimiter };
