'use strict';

/**
 * AppError — Operational errors that should surface to the client.
 * Programmer errors (bugs) are NOT AppErrors — they will be caught by
 * the global error handler and returned as 500 without leaking details.
 */
class AppError extends Error {
  /**
   * @param {string} message - User-facing error message
   * @param {number} statusCode - HTTP status code
   * @param {string} [code] - Machine-readable error code (e.g. 'USER_NOT_FOUND')
   */
  constructor(message, statusCode, code = 'ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    if (details) this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
