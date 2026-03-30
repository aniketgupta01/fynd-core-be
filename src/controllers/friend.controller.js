'use strict';

const friendService = require('../services/friend.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, noContent } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const sendRequest = asyncHandler(async (req, res) => {
  const request = await friendService.sendRequest(req.user.userId, req.params.receiverId);
  return created(res, request, 'Friend request sent');
});

const acceptRequest = asyncHandler(async (req, res) => {
  const result = await friendService.acceptRequest(req.params.requestId, req.user.userId);
  return ok(res, result, 'Friend request accepted');
});

const rejectRequest = asyncHandler(async (req, res) => {
  const result = await friendService.rejectRequest(req.params.requestId, req.user.userId);
  return ok(res, result, 'Friend request rejected');
});

const cancelRequest = asyncHandler(async (req, res) => {
  const result = await friendService.cancelRequest(req.params.requestId, req.user.userId);
  return ok(res, result, 'Friend request cancelled');
});

const listFriends = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { friends, total } = await friendService.listFriends(req.user.userId, { skip, limit });
  const meta = buildPaginationMeta({ page, limit, total });
  return ok(res, friends, 'Friends list retrieved', meta);
});

const removeFriend = asyncHandler(async (req, res) => {
  await friendService.removeFriend(req.user.userId, req.params.friendId);
  return noContent(res);
});

const getPendingRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { requests, total } = await friendService.getPendingRequests(req.user.userId, { skip, limit });
  const meta = buildPaginationMeta({ page, limit, total });
  return ok(res, requests, 'Pending requests retrieved', meta);
});

module.exports = {
  sendRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  listFriends,
  removeFriend,
  getPendingRequests,
};
