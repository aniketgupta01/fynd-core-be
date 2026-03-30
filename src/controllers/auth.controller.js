'use strict';

const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/apiResponse');

const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  return created(res, { id: user._id, username: user.username }, 'Account created successfully');
});

const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login(req.body);

  // Refresh token in HttpOnly cookie for security
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return ok(res, { user, accessToken }, 'Login successful');
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user.userId, req.user.jti);
  res.clearCookie('refreshToken');
  return ok(res, null, 'Logged out successfully');
});

const refresh = asyncHandler(async (req, res) => {
  // Accept refresh token from cookie OR request body
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!refreshToken) {
    const AppError = require('../utils/AppError');
    const { HTTP_STATUS } = require('../config/constants');
    throw new AppError('Refresh token required', HTTP_STATUS.UNAUTHORIZED, 'NO_REFRESH_TOKEN');
  }

  const { accessToken } = await authService.refreshAccessToken(refreshToken);
  return ok(res, { accessToken }, 'Token refreshed');
});

module.exports = { register, login, logout, refresh };
