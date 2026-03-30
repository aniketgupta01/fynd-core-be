'use strict';

const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/friends', require('./friend.routes'));
router.use('/recommendations', require('./recommendation.routes'));
router.use('/feed', require('./feed.routes'));

module.exports = router;
