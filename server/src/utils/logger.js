/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : logger.js
 * Description: Winston logger – console and file transport, log levels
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

const path = require('path');
const winston = require('winston');
const config = require('../config/env');

const LOG_DIR = path.resolve(__dirname, '../../logs');
// Size-capped files so a long-running EC2 instance never fills its disk.
const rotation = { maxsize: 10 * 1024 * 1024, maxFiles: 5, tailable: true };
// ANSI colours only on a real terminal, not in PM2 log files.
const consoleFormats = process.stdout.isTTY ? [winston.format.colorize()] : [];

const logger = winston.createLogger({
  level: config.LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: 'getmypair-api' },
  transports: [
    // Write all logs to console
    new winston.transports.Console({
      format: winston.format.combine(
        ...consoleFormats,
        winston.format.printf(
          ({ timestamp, level, message, ...meta }) => {
            return `${timestamp} [${level}]: ${message} ${
              Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''
            }`;
          }
        )
      ),
    }),
    // Write all logs with level 'error' and below to error.log
    new winston.transports.File({
      filename: path.join(LOG_DIR, 'error.log'),
      level: 'error',
      ...rotation,
    }),
    // Write all logs to combined.log
    new winston.transports.File({
      filename: path.join(LOG_DIR, 'combined.log'),
      ...rotation,
    }),
  ],
});

// If we're not in production, log to the console with simpler format
if (config.NODE_ENV !== 'production') {
  logger.add(
    new winston.transports.Console({
      format: winston.format.simple(),
    })
  );
}

module.exports = logger;