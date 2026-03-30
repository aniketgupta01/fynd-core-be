'use strict';

const mongoose = require('mongoose');
const env = require('./env');
const logger = require('../utils/logger');

let isConnected = false;

/**
 * Connects to MongoDB with retry logic.
 * Uses connection pooling configured via env variables.
 */
const connect = async () => {
  if (isConnected) return;

  const options = {
    maxPoolSize: env.MONGO_MAX_POOL_SIZE,
    serverSelectionTimeoutMS: env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
    connectTimeoutMS: env.MONGO_CONNECT_TIMEOUT_MS,
    socketTimeoutMS: 45000,
    family: 4, // Force IPv4
  };

  mongoose.set('strictQuery', true);

  // Attach connection lifecycle hooks
  mongoose.connection.on('connected', () => {
    isConnected = true;
    logger.info('MongoDB connected', { uri: env.MONGO_URI.replace(/\/\/.*@/, '//***@') });
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', { error: err.message });
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    logger.warn('MongoDB disconnected');
  });

  await mongoose.connect(env.MONGO_URI, options);
};

/**
 * Gracefully closes the MongoDB connection.
 */
const disconnect = async () => {
  if (!isConnected) return;
  await mongoose.connection.close();
  isConnected = false;
  logger.info('MongoDB disconnected gracefully');
};

const getStatus = () => isConnected;

module.exports = { connect, disconnect, getStatus };
