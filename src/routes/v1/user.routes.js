'use strict';

const router = require('express').Router();
const userController = require('../../controllers/user.controller');
const { authenticate } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const userValidator = require('../../validators/user.validator');

// All user routes require authentication
router.use(authenticate);

/**
 * GET /api/v1/users/me
 * Returns the authenticated user's profile (cached)
 */
router.get('/me', userController.getMe);

/**
 * PUT /api/v1/users/me
 * Updates the authenticated user's profile
 */
router.put('/me', validate(userValidator.updateProfile), userController.updateProfile);

/**
 * DELETE /api/v1/users/me
 * Soft-deletes the authenticated user's account
 */
router.delete('/me', userController.deleteAccount);

/**
 * GET /api/v1/users/search?q=query&page=1&limit=20
 * Searches users by username or full name
 */
router.get('/search', validate(userValidator.search, 'query'), userController.searchUsers);

/**
 * GET /api/v1/users/:userId
 * Returns a public profile for any user
 */
router.get('/:userId', userController.getUserById);

module.exports = router;
