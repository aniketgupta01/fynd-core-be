'use strict';

const morgan = require('morgan');
const logger = require('../utils/logger');

// Write Morgan HTTP logs via Winston
const stream = {
  write: (message) => logger.http(message.trim()),
};

const skip = () => process.env.NODE_ENV === 'test';

const requestLogger = morgan(
  ':method :url :status :res[content-length] - :response-time ms :remote-addr',
  { stream, skip },
);

module.exports = requestLogger;
