/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : server.js
 * Description: Entry point – connects DB, starts Express server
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

const app = require('./app');
const connectDB = require('./config/db');
const { disconnectDB } = require('./config/db');
const config = require('./config/env');
const logger = require('./utils/logger');
const { ensureMasterAdmin } = require('./services/adminMaster.seed');
const { startSettlementScheduler, stopSettlementScheduler } = require('./services/settlementScheduler.service');
const { logZohoConfigStatus } = require('./config/zohoEnv');

/**
 * PM2 cluster mode runs several copies of this file (NODE_APP_INSTANCE = 0, 1, ...).
 * One-time jobs (index fix, admin seed, settlement scheduler) must run in one copy only.
 */
const isPrimaryInstance = !process.env.NODE_APP_INSTANCE || process.env.NODE_APP_INSTANCE === '0';

const SHUTDOWN_TIMEOUT_MS = 10000;
let server = null;
let shuttingDown = false;

const shutdown = (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received — shutting down gracefully`);

  const forceExit = setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(exitCode || 1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  stopSettlementScheduler();

  const closeServer = server
    ? new Promise((resolve) => server.close(resolve))
    : Promise.resolve();

  closeServer
    .then(() => disconnectDB())
    .catch((err) => logger.error(`Shutdown error: ${err.message}`))
    .finally(() => process.exit(exitCode));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (err) => {
  logger.error(`Unhandled Rejection: ${err?.stack || err?.message || err}`);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err?.stack || err?.message || err}`);
  process.exit(1);
});

// Connect to database
connectDB()
  .then(async () => {
    if (!isPrimaryInstance) return;

    // Fix email index if needed (allows multiple null emails)
    try {
      const User = require('./models/user.model');
      const indexes = await User.collection.getIndexes();
      
      // Check if email_1 index exists and is not sparse
      if (indexes.email_1 && !indexes.email_1.sparse) {
        logger.info('Fixing email index to allow multiple null values...');
        try {
          await User.collection.dropIndex('email_1');
        } catch (err) {
          // Index might not exist, continue
        }
        await User.collection.createIndex({ email: 1 }, { sparse: true, unique: true });
        logger.info('Email index fixed successfully');
      }
    } catch (error) {
      logger.warn(`Could not fix email index: ${error.message}`);
    }

    try {
      await ensureMasterAdmin();
    } catch (error) {
      logger.warn(`Master admin seed skipped or failed: ${error.message}`);
    }

    startSettlementScheduler();
    logZohoConfigStatus();
  })
  .then(() => {
    server = app.listen(config.PORT, config.HOST, () => {
      const backendUrl = `http://localhost:${config.PORT}`;
      const apiDocsUrl = `${backendUrl}/api-docs`;

      logger.info(
        `Server running in ${config.NODE_ENV} mode on ${config.HOST}:${config.PORT}` +
          (process.env.NODE_APP_INSTANCE ? ` (instance ${process.env.NODE_APP_INSTANCE})` : '')
      );

      // Tells PM2 (wait_ready) this worker accepts traffic → zero-downtime reloads.
      if (typeof process.send === 'function') {
        process.send('ready');
      }

      if (!process.stdout.isTTY) return;

      console.clear();
      console.log('\n');
      console.log('============================================================');
      console.log('  Server started successfully');
      console.log('------------------------------------------------------------');
      console.log('  Status:      running');
      console.log('  Database:    MongoDB connected');
      console.log('  Environment: ' + config.NODE_ENV);
      console.log('  Port:        ' + config.PORT);
      console.log('------------------------------------------------------------');
      console.log('  Backend URL:  ' + backendUrl);
      console.log('  API docs:     ' + apiDocsUrl + '  (hub)');
      console.log('    user / cobbler / repairshops / masteradmin / retailer');
      console.log('    (+ delivery / all)');
      console.log('============================================================');
      console.log('\n');
    });

    // Must exceed Nginx/ALB upstream keepalive (60s) or proxies get random 502s.
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
  })
  .catch((error) => {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  });
