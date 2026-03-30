'use strict';

const router = require('express').Router();
const authController = require('../../controllers/auth.controller');
const validate = require('../../middlewares/validate.middleware');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authLimiter } = require('../../middlewares/rateLimiter.middleware');
const authValidator = require('../../validators/auth.validator');

/**
 * POST /api/v1/auth/register
 * Public — creates a new user account
 */
router.post(
  '/register',
  authLimiter,
  validate(authValidator.register),
  authController.register,
);

/**
 * POST /api/v1/auth/login
 * Public — authenticates user and returns JWT pair
 */
router.post(
  '/login',
  authLimiter,
  validate(authValidator.login),
  authController.login,
);

/**
 * POST /api/v1/auth/refresh
 * Public (refresh token cookie or body)
 */
router.post('/refresh', authController.refresh);

/**
 * POST /api/v1/auth/logout
 * Protected — blacklists the current access token
 */
router.post('/logout', authenticate, authController.logout);

module.exports = router;
