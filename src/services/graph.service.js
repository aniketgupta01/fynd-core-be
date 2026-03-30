'use strict';

const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const cacheService = require('./cache.service');
const { CACHE_KEYS } = require('../config/constants');
const { HTTP_STATUS } = require('../config/constants');
const env = require('../config/env');
const logger = require('../utils/logger');

/**
 * Graph Service — BFS traversal on MongoDB adjacency lists.
 *
 * Data model: User.friends = [ObjectId, ...]
 *
 * BFS strategy:
 *  1. Start from the target user's friends (level 1).
 *  2. For each level-1 friend, fetch THEIR friends (level 2).
 *  3. Exclude: the seed user, already-friends, users already visited.
 *  4. Count mutual connections per candidate and sort descending.
 *
 * All DB reads use `.lean()` (plain JS objects, ~30% faster than Mongoose docs).
 */

const MAX_NODES_PER_LEVEL = 1000; // Safety cap for viral graphs

/**
 * Fetches the friends array for a batch of user IDs.
 * Single round-trip to MongoDB using a $in query.
 *
 * @param {string[]} userIds
 * @returns {Promise<Map<string, string[]>>} userId → [friendId, ...]
 */
const batchFetchFriends = async (userIds) => {
  const users = await User.find(
    { _id: { $in: userIds }, isActive: true },
    { friends: 1 },
  ).lean();

  const map = new Map();
  for (const user of users) {
    map.set(user._id.toString(), user.friends.map((f) => f.toString()));
  }
  return map;
};

/**
 * BFS-based friend recommendations.
 *
 * @param {string} userId - Seed user ID
 * @param {number} [depth=2] - BFS depth (default 2 = friends-of-friends)
 * @param {number} [limit=20] - Max recommendations to return
 * @returns {Promise<Array<{ userId, mutualCount }>>}
 */
const getRecommendations = async (userId, depth, limit) => {
  const maxDepth = depth || env.BFS_MAX_DEPTH;
  const maxResults = limit || env.RECOMMENDATION_LIMIT;

  // Fetch seed user's direct friend set
  const seedUser = await User.findById(userId, { friends: 1, isActive: 1 }).lean();
  if (!seedUser) throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');

  const directFriendSet = new Set(seedUser.friends.map((f) => f.toString()));
  const visited = new Set([userId, ...directFriendSet]);

  // candidateScore tracks mutual connection count per candidate
  const candidateScore = new Map(); // candidateId → mutualCount

  // BFS queue holds user IDs to expand at the next level
  let currentLevel = [...directFriendSet].slice(0, MAX_NODES_PER_LEVEL);

  for (let d = 1; d < maxDepth; d++) {
    if (currentLevel.length === 0) break;

    const friendsMap = await batchFetchFriends(currentLevel);
    const nextLevel = [];

    for (const nodeId of currentLevel) {
      const nodeFriends = friendsMap.get(nodeId) || [];

      for (const candidateId of nodeFriends) {
        if (visited.has(candidateId)) continue;

        // Every direct friend that is also friends with this candidate = +1 mutual
        // We count how many level-1 nodes introduced this candidate
        candidateScore.set(candidateId, (candidateScore.get(candidateId) || 0) + 1);

        if (!nextLevel.includes(candidateId)) {
          nextLevel.push(candidateId);
          visited.add(candidateId);
        }
      }
    }

    currentLevel = nextLevel.slice(0, MAX_NODES_PER_LEVEL);
  }

  if (candidateScore.size === 0) return [];

  // Sort by mutual count descending, limit results
  const sorted = [...candidateScore.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxResults);

  // Hydrate with basic profile data
  const candidateIds = sorted.map(([id]) => id);
  const profiles = await User.find(
    { _id: { $in: candidateIds }, isActive: true },
    { username: 1, 'profile.fullName': 1, 'profile.avatar': 1, friendCount: 1 },
  ).lean();

  const profileMap = new Map(profiles.map((p) => [p._id.toString(), p]));

  return sorted
    .filter(([id]) => profileMap.has(id))
    .map(([id, mutualCount]) => ({
      user: profileMap.get(id),
      mutualCount,
    }));
};

/**
 * Calculates mutual friends between two users.
 * Uses a Set intersection on their friend arrays.
 *
 * @param {string} userIdA
 * @param {string} userIdB
 * @returns {Promise<{ mutualCount: number, mutuals: object[] }>}
 */
const getMutualConnections = async (userIdA, userIdB) => {
  const cacheKey = CACHE_KEYS.MUTUAL(userIdA, userIdB);

  return cacheService.getOrSet(
    cacheKey,
    async () => {
      const [userA, userB] = await Promise.all([
        User.findById(userIdA, { friends: 1 }).lean(),
        User.findById(userIdB, { friends: 1 }).lean(),
      ]);

      if (!userA || !userB) {
        throw new AppError('One or both users not found', HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND');
      }

      const setA = new Set(userA.friends.map((f) => f.toString()));
      const mutualIds = userB.friends
        .map((f) => f.toString())
        .filter((id) => setA.has(id));

      if (mutualIds.length === 0) {
        return { mutualCount: 0, mutuals: [] };
      }

      const mutuals = await User.find(
        { _id: { $in: mutualIds }, isActive: true },
        { username: 1, 'profile.fullName': 1, 'profile.avatar': 1 },
      ).lean();

      return { mutualCount: mutuals.length, mutuals };
    },
    env.MUTUAL_CACHE_TTL,
  );
};

module.exports = { getRecommendations, getMutualConnections, batchFetchFriends };
