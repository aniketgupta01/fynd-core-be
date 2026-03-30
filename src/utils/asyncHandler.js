'use strict';

/**
 * Wraps async route handlers to eliminate try/catch boilerplate.
 * Forwards any thrown error to Express's next() for centralised handling.
 *
 * @param {Function} fn - Async route handler (req, res, next)
 * @returns {Function} Express middleware function
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
