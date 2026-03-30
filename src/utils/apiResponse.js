'use strict';

const { HTTP_STATUS } = require('../config/constants');

/**
 * Standardised API response envelope.
 * All routes should respond through this class to maintain consistency.
 */
class ApiResponse {
  constructor({ statusCode = HTTP_STATUS.OK, success = true, message = 'Success', data = null, meta = null }) {
    this.statusCode = statusCode;
    this.success = success;
    this.message = message;
    if (data !== null) this.data = data;
    if (meta !== null) this.meta = meta;
  }

  send(res) {
    const body = {
      success: this.success,
      message: this.message,
    };
    if (this.data !== undefined) body.data = this.data;
    if (this.meta !== undefined) body.meta = this.meta;

    return res.status(this.statusCode).json(body);
  }
}

// ─── Convenience Factories ────────────────────────────────────────────────────

const ok = (res, data, message = 'Success', meta = null) =>
  new ApiResponse({ statusCode: HTTP_STATUS.OK, data, message, meta }).send(res);

const created = (res, data, message = 'Created successfully') =>
  new ApiResponse({ statusCode: HTTP_STATUS.CREATED, data, message }).send(res);

const noContent = (res) => res.status(HTTP_STATUS.NO_CONTENT).send();

module.exports = { ApiResponse, ok, created, noContent };
