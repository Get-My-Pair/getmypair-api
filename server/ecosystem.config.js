/**
 * PM2 process file for EC2.
 *   First start:  pm2 start ecosystem.config.js --env production && pm2 save
 *   Deploy:       pm2 reload ecosystem.config.js --env production   (zero downtime)
 *
 * Secrets live in server/.env (loaded by src/config/env.js), not here.
 */
const fs = require('fs');
const path = require('path');

/** Read server/.env without touching process.env (so PM2 does not leak it into every app). */
function readDotEnv() {
  try {
    return require('dotenv').parse(fs.readFileSync(path.join(__dirname, '.env')));
  } catch (_) {
    return {};
  }
}

// Footwear background remover (rembg, Python). Only registered once
// deploy/scripts/setup-bgremover.sh has created bgremover/.venv, so deploys on a
// box without it keep working. Listens on localhost only; Node calls it directly.
const bgDir = path.join(__dirname, '..', 'bgremover');
const bgUvicorn = path.join(bgDir, '.venv', 'bin', 'uvicorn');
const dotEnv = readDotEnv();

const bgRemoverApps = fs.existsSync(bgUvicorn)
  ? [
      {
        name: 'getmypair-bgremover',
        script: bgUvicorn,
        args: 'main:app --host 127.0.0.1 --port 8001',
        interpreter: 'none',
        cwd: bgDir,
        instances: 1,
        exec_mode: 'fork',
        max_memory_restart: process.env.BG_MAX_MEMORY || '1500M',
        exp_backoff_restart_delay: 200,
        max_restarts: 20,
        min_uptime: '20s',
        merge_logs: true,
        time: true,
        // Absolute: this app's cwd is bgremover/, not server/.
        out_file: path.join(__dirname, 'logs', 'bgremover-out.log'),
        error_file: path.join(__dirname, 'logs', 'bgremover-error.log'),
        env: {
          U2NET_HOME: path.join(bgDir, 'models'),
          BG_MODEL: dotEnv.BG_MODEL || process.env.BG_MODEL || 'isnet-general-use',
          BG_SERVICE_KEY: dotEnv.BG_REMOVER_KEY || process.env.BG_REMOVER_KEY || '',
          // One CPU thread per cutout keeps the Node API responsive on 2 vCPU boxes.
          OMP_NUM_THREADS: process.env.BG_THREADS || '1',
        },
      },
    ]
  : [];

module.exports = {
  apps: [
    ...bgRemoverApps,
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
