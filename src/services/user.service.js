'use strict';

const User = require('../models/User.model');
const cacheService = require('./cache.service');
const { CACHE_KEYS, HTTP_STATUS } = require('../config/constants');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const logger = require('../utils/logger');

/**
 * Retrieves a user profile by ID using cache-aside pattern.
 */
const getById = async (userId) => {
  const cacheKey = CACHE_KEYS.PROFILE(userId);

  return cacheService.getOrSet(
    cacheKey,
    async () => {
      const user = await User.findOne({ _id: userId, isActive: true }).lean();
      if (!user) throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');
      return user;
    },
    env.PROFILE_CACHE_TTL,
  );
};

/**
 * Updates a user's profile fields. Invalidates cache on update.
 */
const updateProfile = async (userId, updates) => {
  const allowedFields = ['profile.fullName', 'profile.bio', 'profile.avatar', 'profile.location'];

  const flatUpdates = {};
  if (updates.fullName !== undefined) flatUpdates['profile.fullName'] = updates.fullName;
  if (updates.bio !== undefined) flatUpdates['profile.bio'] = updates.bio;
  if (updates.avatar !== undefined) flatUpdates['profile.avatar'] = updates.avatar;
  if (updates.location !== undefined) flatUpdates['profile.location'] = updates.location;

  if (Object.keys(flatUpdates).length === 0) {
    throw new AppError('No valid fields to update', HTTP_STATUS.BAD_REQUEST, 'NO_FIELDS');
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: flatUpdates },
    { new: true, runValidators: true },
  ).lean();

  if (!user) throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');

  // Invalidate profile cache
  await cacheService.del(CACHE_KEYS.PROFILE(userId));

  return user;
};

/**
 * Searches users by username or full name using MongoDB text index.
 * Falls back to regex if the text index isn't available.
 */
const searchUsers = async (query, requesterId, { skip = 0, limit = 20 } = {}) => {
  const baseFilter = { isActive: true, _id: { $ne: requesterId } };

  const filter = {
    ...baseFilter,
    $or: [
      { username: { $regex: query, $options: 'i' } },
      { 'profile.fullName': { $regex: query, $options: 'i' } },
    ],
  };

  const [users, total] = await Promise.all([
    User.find(filter, {
      username: 1,
      'profile.fullName': 1,
      'profile.avatar': 1,
      'profile.location': 1,
      friendCount: 1,
    })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return { users, total };
};

/**
 * Soft-deletes a user account (sets isActive = false).
 * Removes associated cache entries.
 */
const deactivateAccount = async (userId) => {
  await User.findByIdAndUpdate(userId, { $set: { isActive: false } });
  await cacheService.del(
    CACHE_KEYS.PROFILE(userId),
    CACHE_KEYS.RECOMMENDATION(userId),
    CACHE_KEYS.FRIEND_LIST(userId),
  );
};

module.exports = { getById, updateProfile, searchUsers, deactivateAccount };
