'use strict';

const Redis = require('ioredis');
const env = require('./env');
const logger = require('../utils/logger');

let client = null;
let isReady = false;

/**
 * Builds the ioredis client with the configured options.
 * Redis logic is FULLY active — the client attempts to connect on startup.
 * If Redis is unavailable the client will log an error and retry.
 * The rest of the application continues to operate without caching.
 */
const buildClient = () => {
  const options = {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    db: env.REDIS_DB,
    keyPrefix: env.REDIS_KEY_PREFIX,
    connectTimeout: env.REDIS_CONNECT_TIMEOUT,
    maxRetriesPerRequest: 3, // Per-command retry cap (prevents hanging)
    enableReadyCheck: true,
    lazyConnect: true, // Connect explicitly so we control timing

    // Exponential backoff: 50ms → 2000ms cap
    retryStrategy: (times) => {
      if (times > 10) {
        logger.warn('Redis: max reconnect attempts reached, giving up', { attempts: times });
        return null; // Stop retrying
      }
      const delay = Math.min(times * 50, 2000);
      return delay;
    },

    reconnectOnError: (err) => {
      const targetErrors = ['READONLY', 'ECONNRESET', 'ETIMEDOUT'];
      return targetErrors.some((e) => err.message.includes(e));
    },
  };

  if (env.REDIS_PASSWORD) {
    options.password = env.REDIS_PASSWORD;
  }

  return new Redis(options);
};

/**
 * Initialises and connects the Redis client.
 * Errors are caught so they don't crash the application.
 */
const connect = async () => {
  client = buildClient();

  client.on('connect', () => {
    logger.info('Redis connecting...', { host: env.REDIS_HOST, port: env.REDIS_PORT });
  });

  client.on('ready', () => {
    isReady = true;
    logger.info('Redis client ready');
  });

  client.on('error', (err) => {
    // Demote recurring connection errors to warn to avoid log spam
    logger.warn('Redis client error', { error: err.message });
  });

  client.on('close', () => {
    isReady = false;
    logger.warn('Redis connection closed');
  });

  client.on('reconnecting', (ms) => {
    logger.info('Redis reconnecting', { delayMs: ms });
  });

  client.on('end', () => {
    isReady = false;
    logger.warn('Redis connection ended — no more reconnect attempts');
  });

  try {
    await client.connect();
  } catch (err) {
    // Log but do NOT throw — app works without Redis (cache-miss path)
    logger.warn('Redis initial connection failed — caching disabled until Redis is available', {
      error: err.message,
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
    });
  }
};

/**
 * Gracefully disconnects the Redis client.
 */
const disconnect = async () => {
  if (!client) return;
  await client.quit();
  isReady = false;
  client = null;
  logger.info('Redis disconnected gracefully');
};

/** Returns the ioredis client instance (may be null if not yet initialised) */
const getClient = () => client;

/** Returns whether Redis is currently healthy and ready */
const getStatus = () => isReady;

module.exports = { connect, disconnect, getClient, getStatus };
