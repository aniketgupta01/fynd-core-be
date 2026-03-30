'use strict';

const Joi = require('joi');

const objectId = Joi.string()
  .pattern(/^[a-f\d]{24}$/i)
  .messages({ 'string.pattern.base': 'Invalid ID format' });

const pagination = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const mutualConnections = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(20),
});

module.exports = { objectId, pagination, mutualConnections };
