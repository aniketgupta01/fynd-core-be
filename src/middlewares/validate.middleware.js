'use strict';

const AppError = require('../utils/AppError');
const { HTTP_STATUS } = require('../config/constants');

/**
 * Validation middleware factory.
 * Creates an Express middleware that validates req[source] against a Joi schema.
 *
 * @param {import('joi').Schema} schema - Joi schema
 * @param {'body'|'query'|'params'} [source='body'] - Request property to validate
 * @returns {Function} Express middleware
 */
const validate = (schema, source = 'body') => (req, _res, next) => {
  const { error, value } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message,
    }));
    return next(new AppError('Validation failed', HTTP_STATUS.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR', details));
  }

  // Replace with the validated (and stripped) value
  req[source] = value;
  return next();
};

module.exports = validate;
