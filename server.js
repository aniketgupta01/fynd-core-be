'use strict';

require('dotenv').config();

const http = require('http');
const app = require('./src/app');
const db = require('./src/config/database');
const redisConfig = require('./src/config/redis');
const env = require('./src/config/env');
const logger = require('./src/utils/logger');

const server = http.createServer(app);

// ─── Graceful shutdown ────────────────────────────────────────────────────────

let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`${signal} received — starting graceful shutdown`);

  // Stop accepting new connections
  server.close(async () => {
    logger.info('HTTP server closed');
    try {
      await Promise.all([db.disconnect(), redisConfig.disconnect()]);
      logger.info('All connections closed — exiting cleanly');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { error: err.message });
      process.exit(1);
    }
  });

  // Force kill after 10 seconds if graceful shutdown stalls
  setTimeout(() => {
    logger.error('Graceful shutdown timed out — forcing exit');
    process.exit(1);
  }, 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ─── Unhandled promise / exception guards ────────────────────────────────────

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: String(reason) });
  // Let existing requests finish then exit to allow process manager restart
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  shutdown('uncaughtException');
});

// ─── Startup ──────────────────────────────────────────────────────────────────

const start = async () => {
  try {
    // Connect to MongoDB (required — will throw on failure)
    await db.connect();

    // Connect to Redis (optional — errors are caught internally)
    await redisConfig.connect();

    server.listen(env.PORT, () => {
      logger.info(`Server running`, {
        port: env.PORT,
        environment: env.NODE_ENV,
        api: `/api/${env.API_VERSION}`,
      });
    });
  } catch (err) {
    logger.error('Failed to start server', { error: err.message });
    process.exit(1);
  }
};

start();
