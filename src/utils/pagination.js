'use strict';

const { PAGINATION } = require('../config/constants');

/**
 * Parses and clamps pagination parameters from a request query string.
 *
 * @param {object} query - Express req.query
 * @returns {{ page: number, limit: number, skip: number }}
 */
const parsePagination = (query = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || PAGINATION.DEFAULT_PAGE);
  const limit = Math.min(
    Math.max(1, parseInt(query.limit, 10) || PAGINATION.DEFAULT_LIMIT),
    PAGINATION.MAX_LIMIT,
  );
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

/**
 * Builds a pagination metadata object to attach to API responses.
 *
 * @param {{ page: number, limit: number, total: number }} params
 * @returns {{ page, limit, total, totalPages, hasNextPage, hasPrevPage }}
 */
const buildPaginationMeta = ({ page, limit, total }) => {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

module.exports = { parsePagination, buildPaginationMeta };
