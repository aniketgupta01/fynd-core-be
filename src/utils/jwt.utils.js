'use strict';

const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');

/**
 * Signs an access token (short-lived).
 * @param {object} payload - Data to encode (userId, username, etc.)
 * @returns {string} Signed JWT
 */
const signAccessToken = (payload) => {
  return jwt.sign({ ...payload, jti: uuidv4() }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    issuer: 'fynd-core',
    audience: 'fynd-client',
  });
};

/**
 * Signs a refresh token (long-lived, stored in Redis).
 * @param {object} payload
 * @returns {{ token: string, jti: string }}
 */
const signRefreshToken = (payload) => {
  const jti = uuidv4();
  const token = jwt.sign({ ...payload, jti }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    issuer: 'fynd-core',
    audience: 'fynd-client',
  });
  return { token, jti };
};

/**
 * Verifies an access token.
 * @param {string} token
 * @returns {object} Decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'fynd-core',
    audience: 'fynd-client',
  });
};

/**
 * Verifies a refresh token.
 * @param {string} token
 * @returns {object} Decoded payload
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: 'fynd-core',
    audience: 'fynd-client',
  });
};

/**
 * Decodes a token without verification (for inspection only).
 */
const decodeToken = (token) => jwt.decode(token);

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
};
