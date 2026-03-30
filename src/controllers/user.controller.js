'use strict';

const userService = require('../services/user.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok, noContent } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getById(req.user.userId);
  return ok(res, user, 'Profile retrieved');
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.getById(req.params.userId);
  return ok(res, user, 'User profile retrieved');
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await userService.updateProfile(req.user.userId, req.body);
  return ok(res, user, 'Profile updated');
});

const searchUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { users, total } = await userService.searchUsers(req.query.q, req.user.userId, { skip, limit });
  const meta = buildPaginationMeta({ page, limit, total });
  return ok(res, users, 'Search results', meta);
});

const deleteAccount = asyncHandler(async (req, res) => {
  await userService.deactivateAccount(req.user.userId);
  res.clearCookie('refreshToken');
  return noContent(res);
});

module.exports = { getMe, getUserById, updateProfile, searchUsers, deleteAccount };
