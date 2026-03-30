'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const requestLogger = require('./middlewares/requestLogger.middleware');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler.middleware');
const { globalLimiter } = require('./middlewares/rateLimiter.middleware');
const v1Router = require('./routes/v1/index');
const cacheService = require('./services/cache.service');
const db = require('./config/database');
const redisConfig = require('./config/redis');
const logger = require('./utils/logger');

const app = express();

// ─── Security ─────────────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// ─── CORS ─────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: env.NODE_ENV === 'production' ? false : '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ─── Body parsing ────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' })); // Guard against payload flooding
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// ─── Compression ─────────────────────────────────────────────────────────────
app.use(compression());

// ─── Request logging ─────────────────────────────────────────────────────────
app.use(requestLogger);

// ─── Global rate limiter ─────────────────────────────────────────────────────
app.use(globalLimiter);

// ─── Trust proxy (for accurate IPs behind load balancer) ─────────────────────
app.set('trust proxy', 1);

// ─── Health check (unauthenticated, no rate limit) ───────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      mongodb: db.getStatus() ? 'connected' : 'disconnected',
      redis: cacheService.isHealthy() ? 'connected' : 'unavailable',
    },
  });
});

// ─── API v1 Routes ───────────────────────────────────────────────────────────
app.use(`/api/${env.API_VERSION}`, v1Router);

// ─── 404 & Error handling must be last ────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
