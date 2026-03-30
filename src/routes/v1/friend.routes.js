'use strict';

const router = require('express').Router();
const friendController = require('../../controllers/friend.controller');
const { authenticate } = require('../../middlewares/auth.middleware');

router.use(authenticate);

/**
 * GET /api/v1/friends
 * Paginated list of the authenticated user's friends
 */
router.get('/', friendController.listFriends);

/**
 * GET /api/v1/friends/requests/pending
 * Returns pending friend requests received by current user
 */
router.get('/requests/pending', friendController.getPendingRequests);

/**
 * POST /api/v1/friends/request/:receiverId
 * Sends a friend request to a user
 */
router.post('/request/:receiverId', friendController.sendRequest);

/**
 * PUT /api/v1/friends/request/:requestId/accept
 * Accepts an incoming friend request
 */
router.put('/request/:requestId/accept', friendController.acceptRequest);

/**
 * PUT /api/v1/friends/request/:requestId/reject
 * Rejects an incoming friend request
 */
router.put('/request/:requestId/reject', friendController.rejectRequest);

/**
 * DELETE /api/v1/friends/request/:requestId/cancel
 * Cancels a sent friend request
 */
router.delete('/request/:requestId/cancel', friendController.cancelRequest);

/**
 * DELETE /api/v1/friends/:friendId
 * Removes an existing friendship (bidirectional)
 */
router.delete('/:friendId', friendController.removeFriend);

module.exports = router;
