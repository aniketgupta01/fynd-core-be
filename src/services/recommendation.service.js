'use strict';

const graphService = require('./graph.service');
const cacheService = require('./cache.service');
const AppError = require('../utils/AppError');
const { CACHE_KEYS, HTTP_STATUS } = require('../config/constants');
const env = require('../config/env');

/**
 * Recommendation service — orchestrates BFS + Redis caching.
 * Implements cache-aside pattern.
 */

/**
 * Returns friend recommendations for a user.
 * First checks Redis; on miss, runs BFS and caches the result.
 *
 * @param {string} userId
 * @param {number} [limit]
 * @returns {Promise<Array>}
 */
const getRecommendations = async (userId, limit) => {
  const cacheKey = CACHE_KEYS.RECOMMENDATION(userId);

  return cacheService.getOrSet(
    cacheKey,
    () => graphService.getRecommendations(userId, env.BFS_MAX_DEPTH, limit || env.RECOMMENDATION_LIMIT),
    env.RECOMMENDATION_CACHE_TTL,
  );
};

/**
 * Returns mutual connections between two users.
 * Delegated to graph service (which internally handles caching).
 *
 * @param {string} userIdA
 * @param {string} userIdB
 */
const getMutualConnections = async (userIdA, userIdB) => {
  if (userIdA === userIdB) {
    throw new AppError('Cannot check mutual connections with yourself', HTTP_STATUS.BAD_REQUEST, 'SELF_MUTUAL');
  }
  return graphService.getMutualConnections(userIdA, userIdB);
};

/**
 * Invalidates the recommendation cache for a user.
 * Called externally when the social graph changes (friend add/remove).
 */
const invalidateRecommendationCache = async (userId) => {
  await cacheService.del(CACHE_KEYS.RECOMMENDATION(userId));
};

module.exports = { getRecommendations, getMutualConnections, invalidateRecommendationCache };
