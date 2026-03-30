'use strict';

const mongoose = require('mongoose');
const User = require('../models/User.model');
const cacheService = require('./cache.service');
const { CACHE_KEYS, HTTP_STATUS } = require('../config/constants');
const AppError = require('../utils/AppError');
const env = require('../config/env');

/**
 * Feed service — aggregation-based activity feed from friends.
 *
 * Currently surfaces: recent friend connections of the user's friends.
 * This is intentionally lightweight — in a full system you'd have
 * an Activity/Post collection. The pattern (cache-aside + aggregation)
 * is identical and can be extended trivially.
 */

/**
 * Generates a paginated social feed for a user.
 * Shows peers sorted by recent friend activity (friend count desc as proxy).
 *
 * @param {string} userId
 * @param {{ page: number, limit: number, skip: number }} pagination
 */
const getFeed = async (userId, { page = 1, limit = 20, skip = 0 } = {}) => {
  const cacheKey = CACHE_KEYS.FEED(userId, page);

  return cacheService.getOrSet(
    cacheKey,
    async () => {
      const user = await User.findById(userId, { friends: 1 }).lean();
      if (!user) throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');

      if (!user.friends || user.friends.length === 0) {
        return { items: [], total: 0 };
      }

      // Fetch friend profiles with basic activity signals
      const [items, total] = await Promise.all([
        User.find(
          { _id: { $in: user.friends }, isActive: true },
          {
            username: 1,
            'profile.fullName': 1,
            'profile.avatar': 1,
            'profile.bio': 1,
            'profile.location': 1,
            friendCount: 1,
            createdAt: 1,
            updatedAt: 1,
          },
        )
          .sort({ updatedAt: -1 }) // Most recently active first
          .skip(skip)
          .limit(limit)
          .lean(),
        User.countDocuments({ _id: { $in: user.friends }, isActive: true }),
      ]);

      return { items, total };
    },
    env.FEED_CACHE_TTL,
  );
};

module.exports = { getFeed };
