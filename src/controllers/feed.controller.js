'use strict';

const feedService = require('../services/feed.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const getFeed = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total } = await feedService.getFeed(req.user.userId, { page, limit, skip });
  const meta = buildPaginationMeta({ page, limit, total });
  return ok(res, items, 'Feed retrieved', meta);
});

module.exports = { getFeed };
