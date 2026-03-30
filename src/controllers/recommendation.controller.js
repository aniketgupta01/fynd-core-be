'use strict';

const recommendationService = require('../services/recommendation.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/apiResponse');

const getRecommendations = asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || undefined;
  const recommendations = await recommendationService.getRecommendations(req.user.userId, limit);
  return ok(res, recommendations, 'Friend recommendations retrieved');
});

const getMutualConnections = asyncHandler(async (req, res) => {
  const result = await recommendationService.getMutualConnections(
    req.user.userId,
    req.params.userId,
  );
  return ok(res, result, 'Mutual connections retrieved');
});

module.exports = { getRecommendations, getMutualConnections };
