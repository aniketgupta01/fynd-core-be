'use strict';

const User = require('../models/User.model');
const jwtUtils = require('../utils/jwt.utils');
const cacheService = require('./cache.service');
const AppError = require('../utils/AppError');
const { CACHE_KEYS, HTTP_STATUS } = require('../config/constants');
const env = require('../config/env');
const logger = require('../utils/logger');

// Refresh token TTL in seconds (parsed from e.g. "7d")
const parseTTL = (str) => {
  const units = { s: 1, m: 60, h: 3600, d: 86400 };
  const match = str.match(/^(\d+)([smhd])$/);
  if (!match) return 604800; // default 7 days
  return parseInt(match[1], 10) * units[match[2]];
};

const REFRESH_TTL = parseTTL(env.JWT_REFRESH_EXPIRES_IN);

/**
 * Registers a new user.
 */
const register = async ({ username, email, password, fullName }) => {
  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }],
  });

  if (existing) {
    const field = existing.email === email.toLowerCase() ? 'email' : 'username';
    throw new AppError(`A user with this ${field} already exists`, HTTP_STATUS.CONFLICT, 'DUPLICATE_USER');
  }

  const user = new User({
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    passwordHash: password, // Pre-save hook will hash it
    profile: { fullName },
  });

  await user.save();
  return user;
};

/**
 * Logs a user in, issues access + refresh tokens.
 * Refresh token is stored in Redis with TTL.
 */
const login = async ({ email, password }) => {
  const user = await User.findByEmailWithPassword(email);
  if (!user) {
    throw new AppError('Invalid email or password', HTTP_STATUS.UNAUTHORIZED, 'INVALID_CREDENTIALS');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password', HTTP_STATUS.UNAUTHORIZED, 'INVALID_CREDENTIALS');
  }

  const payload = { userId: user._id.toString(), username: user.username };

  const accessToken = jwtUtils.signAccessToken(payload);
  const { token: refreshToken, jti } = jwtUtils.signRefreshToken(payload);

  // Store refresh token in Redis for validation on refresh
  const cacheKey = CACHE_KEYS.REFRESH_TOKEN(user._id.toString());
  await cacheService.set(cacheKey, { jti, userId: user._id.toString() }, REFRESH_TTL);

  return {
    user: user.toPublicJSON(),
    accessToken,
    refreshToken,
  };
};

/**
 * Refreshes the access token using a valid refresh token.
 */
const refreshAccessToken = async (refreshToken) => {
  let decoded;
  try {
    decoded = jwtUtils.verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', HTTP_STATUS.UNAUTHORIZED, 'INVALID_REFRESH_TOKEN');
  }

  const cacheKey = CACHE_KEYS.REFRESH_TOKEN(decoded.userId);
  const stored = await cacheService.get(cacheKey);

  if (!stored || stored.jti !== decoded.jti) {
    throw new AppError('Refresh token has been revoked', HTTP_STATUS.UNAUTHORIZED, 'TOKEN_REVOKED');
  }

  // Issue a new access token
  const newAccessToken = jwtUtils.signAccessToken({
    userId: decoded.userId,
    username: decoded.username,
  });

  return { accessToken: newAccessToken };
};

/**
 * Logs out a user by revoking their refresh token and blacklisting the access token jti.
 */
const logout = async (userId, accessTokenJti) => {
  await Promise.all([
    cacheService.del(CACHE_KEYS.REFRESH_TOKEN(userId)),
    // Blacklist the access token until it naturally expires (15m)
    cacheService.set(CACHE_KEYS.TOKEN_BLACKLIST(accessTokenJti), '1', 900),
  ]);
};

module.exports = { register, login, refreshAccessToken, logout };
