/**
 * PM2 process file for EC2.
 *   First start:  pm2 start ecosystem.config.js --env production && pm2 save
 *   Deploy:       pm2 reload ecosystem.config.js --env production   (zero downtime)
 *
 * Secrets live in server/.env (loaded by src/config/env.js), not here.
 */
module.exports = {
  apps: [
    {
      name: 'getmypair-api',
      script: 'src/server.js',
      cwd: __dirname,
      // One worker per vCPU. Override with PM2_INSTANCES=1 on very small instances.
      instances: process.env.PM2_INSTANCES || 'max',
      exec_mode: 'cluster',
      // Worker calls process.send('ready') after MongoDB connects and the port is open.
      wait_ready: true,
      listen_timeout: 30000,
      kill_timeout: 12000,
      max_memory_restart: process.env.PM2_MAX_MEMORY || '700M',
      exp_backoff_restart_delay: 200,
      max_restarts: 20,
      min_uptime: '20s',
      merge_logs: true,
      time: true,
      out_file: './logs/pm2-out.log',
      error_file: './logs/pm2-error.log',
      env: {
        NODE_ENV: 'development',
      },
      env_production: {
        NODE_ENV: 'production',
        // Node only listens on localhost; Nginx is the public entry point.
        HOST: '127.0.0.1',
        PORT: 3000,
        TRUST_PROXY: 1,
      },
    },
  ],
};
