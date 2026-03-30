'use strict';

const router = require('express').Router();
const feedController = require('../../controllers/feed.controller');
const { authenticate } = require('../../middlewares/auth.middleware');

router.use(authenticate);

/**
 * GET /api/v1/feed?page=1&limit=20
 * Returns a paginated feed of friends' activity (Redis cached, 2 min TTL)
 */
router.get('/', feedController.getFeed);

module.exports = router;
