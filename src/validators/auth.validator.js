'use strict';

const Joi = require('joi');

const register = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).lowercase().required(),
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().required(),
  password: Joi.string()
    .min(8)
    .max(72)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_#])[A-Za-z\d@$!%*?&_#]+$/)
    .required()
    .messages({
      'string.pattern.base': 'Password must include uppercase, lowercase, a number, and a special character',
    }),
  fullName: Joi.string().trim().max(100).optional(),
});

const login = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().required(),
  password: Joi.string().required(),
});

const refreshToken = Joi.object({
  refreshToken: Joi.string().required(),
});

module.exports = { register, login, refreshToken };
