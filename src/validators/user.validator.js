'use strict';

const Joi = require('joi');

const updateProfile = Joi.object({
  fullName: Joi.string().trim().max(100).optional(),
  bio: Joi.string().trim().max(500).allow('').optional(),
  avatar: Joi.string().uri().max(500).allow('').optional(),
  location: Joi.string().trim().max(100).allow('').optional(),
}).min(1);

const search = Joi.object({
  q: Joi.string().trim().min(1).max(100).required(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

module.exports = { updateProfile, search };
