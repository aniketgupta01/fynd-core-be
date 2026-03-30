'use strict';

const mongoose = require('mongoose');
const { HTTP_STATUS } = require('../config/constants');
const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

/**
 * Converts Mongoose validation errors to AppError format.
 */
const handleMongooseValidationError = (err) => {
  const details = Object.values(err.errors).map((e) => ({
    field: e.path,
    message: e.message,
  }));
  return new AppError('Validation failed', HTTP_STATUS.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR');
};

/**
 * Converts Mongoose duplicate key error to a friendly conflict error.
 */
const handleDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  return new AppError(
    `A record with this ${field} already exists`,
    HTTP_STATUS.CONFLICT,
    'DUPLICATE_KEY',
  );
};

/**
 * Converts Mongoose CastError (bad ObjectId) to a 400.
 */
const handleCastError = (err) => {
  return new AppError(`Invalid value for field: ${err.path}`, HTTP_STATUS.BAD_REQUEST, 'INVALID_ID');
};

/**
 * Central error handling middleware.
 * Distinguishes operational errors (AppError) from programmer errors.
 * Never leaks stack traces to clients in production.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let error = err;

  // Normalise known error types
  if (err instanceof mongoose.Error.ValidationError) {
    error = handleMongooseValidationError(err);
  } else if (err.code === 11000) {
    error = handleDuplicateKeyError(err);
  } else if (err instanceof mongoose.Error.CastError) {
    error = handleCastError(err);
  } else if (err.name === 'TokenExpiredError') {
    error = new AppError('Token expired', HTTP_STATUS.UNAUTHORIZED, 'TOKEN_EXPIRED');
  } else if (err.name === 'JsonWebTokenError') {
    error = new AppError('Invalid token', HTTP_STATUS.UNAUTHORIZED, 'INVALID_TOKEN');
  }

  const statusCode = error.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  const isOperational = error.isOperational === true;

  // Log full details server-side
  const logData = {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    error: err.message,
    code: error.code,
  };

  if (!isOperational) {
    logData.stack = err.stack;
    logger.error('Unhandled error', logData);
  } else {
    logger.warn('Operational error', logData);
  }

  const body = {
    success: false,
    message: isOperational ? error.message : 'An unexpected error occurred',
    code: error.code || 'INTERNAL_ERROR',
  };

  if (error.details) body.details = error.details;

  // Include stack trace only in development for programmer errors
  if (!isOperational && process.env.NODE_ENV === 'development') {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
};

/**
 * 404 handler — must be registered after all routes.
 */
const notFoundHandler = (req, res) => {
  res.status(HTTP_STATUS.NOT_FOUND).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: 'NOT_FOUND',
  });
};

module.exports = { errorHandler, notFoundHandler };
