/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : db.js
 * Description: MongoDB connection and connectDB helper
 * ----------------------------------------------------------------------------
 * Developer  : C Ranjith Kumar
 * LinkedIn         : https://www.linkedin.com/in/coding-ranjith/
 * Personal GitHub  : https://github.com/CodingRanjith
 * Project GitHub   : https://github.com/Ranjithgmp
 * Personal Email   : ranjith.c96me@gmail.com
 * Project Email    : ranjith.kumar@getmypair.com
 * ----------------------------------------------------------------------------
 * Last modified : 2025-03-03
 * ----------------------------------------------------------------------------
 */

const mongoose = require('mongoose');
const config = require('./env');
const logger = require('../utils/logger');

const MAX_CONNECT_ATTEMPTS = 5;

const buildOptions = () => {
  const options = {
    maxPoolSize: config.MONGODB_MAX_POOL_SIZE,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    // Skip slow IPv6 lookups on EC2 / Atlas SRV records.
    family: 4,
  };
  if (config.MONGODB_TLS_CA_FILE) {
    // Amazon DocumentDB requires TLS with the AWS CA bundle and does not support retryable writes.
    options.tls = true;
    options.tlsCAFile = config.MONGODB_TLS_CA_FILE;
    options.retryWrites = false;
  }
  return options;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Connect with retries so a brief network blip during deploy doesn't crash-loop the process. */
const connectDB = async () => {
  mongoose.connection.on('error', (err) => {
    logger.error(`MongoDB connection error: ${err.message}`);
  });
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected');
  });

  for (let attempt = 1; attempt <= MAX_CONNECT_ATTEMPTS; attempt += 1) {
    try {
      const conn = await mongoose.connect(config.MONGODB_URI, buildOptions());
      logger.info(`MongoDB Connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      logger.error(`MongoDB connection attempt ${attempt}/${MAX_CONNECT_ATTEMPTS} failed: ${error.message}`);
      if (attempt === MAX_CONNECT_ATTEMPTS) throw error;
      await wait(Math.min(2000 * attempt, 10000));
    }
  }
  return null;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed');
  }
};

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;