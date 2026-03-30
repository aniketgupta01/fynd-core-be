'use strict';

/**
 * Application-wide constants.
 * Centralising these avoids magic strings and numbers scattered across the codebase.
 */

// ─── Cache Key Prefixes ──────────────────────────────────────────────────────
const CACHE_KEYS = {
  RECOMMENDATION: (userId) => `recommendations:${userId}`,
  MUTUAL: (userA, userB) => {
    // Canonical ordering so A,B and B,A resolve to the same key
    const [a, b] = [userA.toString(), userB.toString()].sort();
    return `mutuals:${a}:${b}`;
  },
  PROFILE: (userId) => `profile:${userId}`,
  FEED: (userId, page) => `feed:${userId}:page:${page}`,
  REFRESH_TOKEN: (userId) => `refresh:${userId}`,
  TOKEN_BLACKLIST: (jti) => `blacklist:${jti}`,
  FRIEND_LIST: (userId) => `friends:${userId}`,
};

// ─── HTTP Status Codes ───────────────────────────────────────────────────────
const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
};

// ─── Friend Request Statuses ─────────────────────────────────────────────────
const FRIEND_REQUEST_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};

// ─── Pagination ───────────────────────────────────────────────────────────────
const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};

// ─── Graph / BFS ──────────────────────────────────────────────────────────────
const GRAPH = {
  MAX_BFS_DEPTH: 2,
  MAX_NODES_PER_LEVEL: 1000, // Guard against ultra high-degree nodes
};

module.exports = {
  CACHE_KEYS,
  HTTP_STATUS,
  FRIEND_REQUEST_STATUS,
  PAGINATION,
  GRAPH,
};
