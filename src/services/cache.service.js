'use strict';

const redisConfig = require('../config/redis');
const logger = require('../utils/logger');

/**
 * Cache service — thin wrapper over the ioredis client.
 *
 * All methods catch Redis errors gracefully so that a Redis outage
 * never crashes the application.  Callers receive `null` on errors
 * and should treat it as a cache miss.
 */

/** @returns {import('ioredis').Redis|null} */
const getClient = () => redisConfig.getClient();

/**
 * Retrieves a cached JSON value by key.
 * @returns {*|null} Parsed value, or null on miss/error
 */
const get = async (key) => {
  const client = getClient();
  if (!client || !redisConfig.getStatus()) return null;

  try {
    const raw = await client.get(key);
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch (err) {
    logger.warn('Cache GET error', { key, error: err.message });
    return null;
  }
};

/**
 * Stores a value in Redis as JSON with an optional TTL (seconds).
 * @param {string} key
 * @param {*} value - Will be JSON-serialised
 * @param {number} [ttl] - Expiry in seconds (omit for no expiry)
 */
const set = async (key, value, ttl) => {
  const client = getClient();
  if (!client || !redisConfig.getStatus()) return;

  try {
    const serialised = JSON.stringify(value);
    if (ttl) {
      await client.setex(key, ttl, serialised);
    } else {
      await client.set(key, serialised);
    }
  } catch (err) {
    logger.warn('Cache SET error', { key, error: err.message });
  }
};

/**
 * Deletes one or more keys.
 * @param {...string} keys
 */
const del = async (...keys) => {
  const client = getClient();
  if (!client || !redisConfig.getStatus()) return;

  try {
    if (keys.length > 0) await client.del(...keys);
  } catch (err) {
    logger.warn('Cache DEL error', { keys, error: err.message });
  }
};

/**
 * Deletes all keys matching a glob pattern using SCAN (non-blocking).
 * @param {string} pattern - Glob pattern, e.g. 'fynd:recommendations:*'
 */
const delPattern = async (pattern) => {
  const client = getClient();
  if (!client || !redisConfig.getStatus()) return;

  try {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        // Strip the key prefix because ioredis adds it on write but not on scan results
        await client.del(...keys);
      }
    } while (cursor !== '0');
  } catch (err) {
    logger.warn('Cache DEL_PATTERN error', { pattern, error: err.message });
  }
};

/**
 * Cache-aside helper.
 * Tries to get `key` from Redis; on a miss it calls `fetcher()`,
 * stores the result, and returns it.
 *
 * @param {string} key
 * @param {Function} fetcher - Async function returning the fresh value
 * @param {number} [ttl] - TTL in seconds
 * @returns {Promise<*>}
 */
const getOrSet = async (key, fetcher, ttl) => {
  const cached = await get(key);
  if (cached !== null) {
    logger.debug('Cache HIT', { key });
    return cached;
  }

  logger.debug('Cache MISS', { key });
  const value = await fetcher();
  // Don't cache null/undefined — let the caller handle it
  if (value != null) {
    await set(key, value, ttl);
  }
  return value;
};

/**
 * Checks whether Redis is currently healthy.
 */
const isHealthy = () => redisConfig.getStatus();

module.exports = { get, set, del, delPattern, getOrSet, isHealthy };
