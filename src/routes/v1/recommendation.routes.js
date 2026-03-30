'use strict';

const router = require('express').Router();
const recommendationController = require('../../controllers/recommendation.controller');
const { authenticate } = require('../../middlewares/auth.middleware');
const { graphLimiter } = require('../../middlewares/rateLimiter.middleware');

router.use(authenticate);
router.use(graphLimiter);

/**
 * GET /api/v1/recommendations?limit=20
 * BFS-based friend recommendations (Redis cached, 5 min TTL)
 */
router.get('/', recommendationController.getRecommendations);

/**
 * GET /api/v1/recommendations/mutual/:userId
 * Mutual connections between current user and target user (Redis cached, 10 min TTL)
 */
router.get('/mutual/:userId', recommendationController.getMutualConnections);

module.exports = router;
