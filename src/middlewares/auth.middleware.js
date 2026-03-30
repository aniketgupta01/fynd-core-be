'use strict';

const jwtUtils = require('../utils/jwt.utils');
const cacheService = require('../services/cache.service');
const AppError = require('../utils/AppError');
const { HTTP_STATUS, CACHE_KEYS } = require('../config/constants');

/**
 * Authenticates a request by verifying the Bearer JWT access token.
 * Checks the token's jti against the Redis blacklist (logout support).
 * Attaches the decoded payload to req.user.
 */
const authenticate = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authorization token required', HTTP_STATUS.UNAUTHORIZED, 'NO_TOKEN');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwtUtils.verifyAccessToken(token);

    // Check if token has been blacklisted (after logout)
    const blacklisted = await cacheService.get(CACHE_KEYS.TOKEN_BLACKLIST(decoded.jti));
    if (blacklisted) {
      throw new AppError('Token has been revoked', HTTP_STATUS.UNAUTHORIZED, 'TOKEN_REVOKED');
    }

    req.user = {
      userId: decoded.userId,
      username: decoded.username,
      jti: decoded.jti,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Access token expired', HTTP_STATUS.UNAUTHORIZED, 'TOKEN_EXPIRED'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token', HTTP_STATUS.UNAUTHORIZED, 'INVALID_TOKEN'));
    }
    next(err);
  }
};

module.exports = { authenticate };
