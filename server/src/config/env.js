/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : env.js
 * Description: Environment config – NODE_ENV, PORT, JWT, MongoDB, CORS, etc.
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
// Load server/.env (local and EC2). Variables already in process.env win over the file.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

/** Express "trust proxy": hop count ("1"), boolean ("true"/"false") or a subnet list. */
const parseTrustProxy = (value) => {
  const raw = String(value ?? '').trim();
  if (!raw) return 1;
  if (/^\d+$/.test(raw)) return parseInt(raw, 10);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
};

const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || 3000,
  /** Use 127.0.0.1 on EC2 so only Nginx can reach Node. */
  HOST: process.env.HOST || '0.0.0.0',
  /** 1 = one proxy in front (Nginx). Use 2 for ALB → Nginx → Node. */
  TRUST_PROXY: parseTrustProxy(process.env.TRUST_PROXY),
  MONGODB_MAX_POOL_SIZE: parseInt(process.env.MONGODB_MAX_POOL_SIZE, 10) || 20,
  /** Amazon DocumentDB only: path to global-bundle.pem. Leave empty for MongoDB Atlas. */
  MONGODB_TLS_CA_FILE: process.env.MONGODB_TLS_CA_FILE || '',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/getmypair',
  JWT_SECRET: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
<<<<<<< HEAD
  JWT_EXPIRE: process.env.JWT_EXPIRE || '5m',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-in-production',
  JWT_REFRESH_EXPIRE: process.env.JWT_REFRESH_EXPIRE || '7d',
  OTP_EXPIRE_MINUTES: parseInt(process.env.OTP_EXPIRE_MINUTES) || 5,
=======
  JWT_EXPIRE: process.env.JWT_EXPIRE || '15m',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-in-production',
  JWT_REFRESH_EXPIRE: process.env.JWT_REFRESH_EXPIRE || '7d',
  OTP_EXPIRE_MINUTES: parseInt(process.env.OTP_EXPIRE_MINUTES) || 10,
>>>>>>> origin/main
  OTP_LENGTH: parseInt(process.env.OTP_LENGTH) || 6,
  OTP_MAX_ATTEMPTS: parseInt(process.env.OTP_MAX_ATTEMPTS) || 3,
  /** Resend.com — preferred for portal OTP emails */
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  /** Verified sender, e.g. "GetMyPair <noreply@yourdomain.com>" or onboarding@resend.dev for tests */
  RESEND_FROM_EMAIL:
    process.env.RESEND_FROM_EMAIL ||
    process.env.SMTP_FROM ||
    process.env.MAIL_FROM ||
    'GetMyPair <onboarding@resend.dev>',
  SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
  SMTP_PORT: parseInt(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
  RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
  /** When true, some portal responses may include OTP for local testing. */
  RETURN_OTP_IN_RESPONSE: process.env.RETURN_OTP_IN_RESPONSE === 'true' || process.env.RETURN_OTP_IN_RESPONSE === '1',
  /**
   * Phone login SMS is platform-based (no USE_MSG91_SMS env):
   * - X-Client-Platform: web → Dev OTP in API response
   * - X-Client-Platform: android/ios → MSG91 production SMS
   */
  /** MSG91 auth key (Dashboard → API). Never return this to clients. */
  MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY || '',
  /**
   * MSG91 Flow / SMS template id (SMS → Templates). Preferred over OTP templates.
   * Falls back to MSG91_TEMPLATE_ID when unset.
   */
  MSG91_FLOW_ID: process.env.MSG91_FLOW_ID || '',
  /**
   * Legacy alias for flow/template id. Prefer MSG91_FLOW_ID.
   * Kept so existing deployments keep working after switching to Flow SMS.
   */
  MSG91_TEMPLATE_ID: process.env.MSG91_TEMPLATE_ID || '6ac5f1bbbfdc2cd1a6051a62',
  /** Optional sender id when the flow uses FromAPI. Otherwise set on the flow. */
  MSG91_SENDER_ID: process.env.MSG91_SENDER_ID || '',
  /**
   * Variable name inside the Flow template for the login code (##number## → number).
   * Must match the flow variable exactly (case-sensitive).
   */
  MSG91_OTP_VAR: process.env.MSG91_OTP_VAR || 'number',
  /**
   * Android SMS Retriever app hash (11 chars) for silent OTP autofill.
   * Computed from release keystore + applicationId (com.getmypair.userapp).
   * When set, OTP SMS includes this hash so Google does not show the Allow dialog.
   */
  ANDROID_SMS_APP_HASH: String(process.env.ANDROID_SMS_APP_HASH || 'lqQ0L8S+Cvo').trim(),
  MAX_LOGIN_ATTEMPTS: parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5,
  LOCKOUT_DURATION_MINUTES: parseInt(process.env.LOCKOUT_DURATION_MINUTES) || 30,

  // Amazon S3 file storage. Credentials come from the EC2 IAM role (or AWS_ACCESS_KEY_ID /
  // AWS_SECRET_ACCESS_KEY for local runs) — the AWS SDK reads them itself.
  // Without a bucket (development only) uploads are written to server/uploads.
  AWS_REGION: process.env.AWS_REGION || 'ap-south-1',
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || '',
  /**
   * Public base URL for uploaded files, e.g. https://cdn.getmypair.com (CloudFront).
   * Empty = direct S3 URL https://<bucket>.s3.<region>.amazonaws.com
   */
  AWS_S3_PUBLIC_URL: String(process.env.AWS_S3_PUBLIC_URL || process.env.AWS_CLOUDFRONT_URL || '')
    .trim()
    .replace(/\/+$/, ''),

  /** remove.bg — server-only; never ship this key in mobile/web clients */
  REMOVE_BG_API_KEY: process.env.REMOVE_BG_API_KEY || '',

  /**
   * Google Maps / Directions (server). Prefer setting it in server/.env.
   * Used for road distance + driving ETA for delivery navigation.
   */
  GOOGLE_MAPS_API_KEY:
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_SERVER_KEY ||
    '',

  /** Public website origin used in Repairshops credential emails */
  CLIENT_WEB_URL: (
    process.env.CLIENT_WEB_URL ||
    process.env.PUBLIC_WEB_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://getmypair.com' : 'http://localhost:5173')
  ).replace(/\/$/, ''),

  /** Master admin HTML dashboard (/admin) – JWT lifetime */
  ADMIN_JWT_EXPIRE: process.env.ADMIN_JWT_EXPIRE || '12h',
  /** Resend sandbox only delivers to the account owner until a domain is verified */
  RESEND_SANDBOX_OWNER_EMAIL:
    process.env.RESEND_SANDBOX_OWNER_EMAIL || 'ranjith.kumar@getmypair.com',

  /** Single Masteradmin account — override in production via server/.env */
  MASTER_ADMIN_EMAIL: process.env.MASTER_ADMIN_EMAIL || 'rajeshrathnam@getmypair.com',
  MASTER_ADMIN_PASSWORD: process.env.MASTER_ADMIN_PASSWORD || 'Rathnam@1975',

  // Zoho Payments (OAuth — do not put Client ID in ZOHO_API_KEY)
  ZOHO_CLIENT_ID: process.env.ZOHO_CLIENT_ID || '',
  ZOHO_CLIENT_SECRET: process.env.ZOHO_CLIENT_SECRET || '',
  ZOHO_REFRESH_TOKEN: process.env.ZOHO_REFRESH_TOKEN || '',
  ZOHO_REDIRECT_URI: process.env.ZOHO_REDIRECT_URI || process.env.ZOHO_PAYMENT_RETURN_URL || '',
  ZOHO_ACCOUNTS_URL: process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.in',
  /** Optional static access token (expires ~1h). Prefer ZOHO_REFRESH_TOKEN for production. */
  ZOHO_API_KEY: process.env.ZOHO_API_KEY || '',
  ZOHO_ACCOUNT_ID: process.env.ZOHO_ACCOUNT_ID || '',
  ZOHO_PAYMENT_CURRENCY: process.env.ZOHO_PAYMENT_CURRENCY || 'INR',
  ZOHO_WEBHOOK_SECRET: process.env.ZOHO_WEBHOOK_SECRET || '',
  /** Signing key from Zoho Payments → Settings → Developer Space (return URL / widget verification). */
  ZOHO_SIGNING_KEY: process.env.ZOHO_SIGNING_KEY || '',
  ZOHO_PAYMENTS_BASE_URL: process.env.ZOHO_PAYMENTS_BASE_URL || 'https://payments.zoho.in/api/v1',
  ZOHO_PAYMENT_RETURN_URL: process.env.ZOHO_PAYMENT_RETURN_URL || '',
  ZOHO_PAYMENTS_MOCK: process.env.ZOHO_PAYMENTS_MOCK === 'true' || process.env.ZOHO_PAYMENTS_MOCK === '1',
  /** Zoho Payments sandbox credentials (used when app sends paymentMode=sandbox). */
  ZOHO_SANDBOX_CLIENT_ID: process.env.ZOHO_SANDBOX_CLIENT_ID || '',
  ZOHO_SANDBOX_CLIENT_SECRET: process.env.ZOHO_SANDBOX_CLIENT_SECRET || '',
  ZOHO_SANDBOX_REFRESH_TOKEN: process.env.ZOHO_SANDBOX_REFRESH_TOKEN || '',
  ZOHO_SANDBOX_ACCOUNT_ID: process.env.ZOHO_SANDBOX_ACCOUNT_ID || '',
  ZOHO_SANDBOX_API_KEY: process.env.ZOHO_SANDBOX_API_KEY || '',
  ZOHO_SANDBOX_PAYMENTS_BASE_URL:
    process.env.ZOHO_SANDBOX_PAYMENTS_BASE_URL || 'https://paymentssandbox.zoho.in/api/v1',
  ZOHO_SANDBOX_ACCOUNTS_URL: process.env.ZOHO_SANDBOX_ACCOUNTS_URL || '',
  API_PUBLIC_BASE_URL: process.env.API_PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  /** Production server listed in Swagger UI. */
  SWAGGER_PRODUCTION_URL: String(process.env.API_PUBLIC_BASE_URL || 'https://api.getmypair.com').replace(/\/+$/, ''),

  // Settlement scheduler
  SETTLEMENT_SCHEDULER_ENABLED:
    process.env.SETTLEMENT_SCHEDULER_ENABLED !== 'false' &&
    process.env.SETTLEMENT_SCHEDULER_ENABLED !== '0',
  SETTLEMENT_SCHEDULER_INTERVAL_MS:
    parseInt(process.env.SETTLEMENT_SCHEDULER_INTERVAL_MS, 10) || 60 * 60 * 1000,
};

if (config.NODE_ENV === 'production') {
  const required = [
    'MONGODB_URI',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'API_PUBLIC_BASE_URL',
    'AWS_S3_BUCKET',
    'MASTER_ADMIN_EMAIL',
    'MASTER_ADMIN_PASSWORD',
  ];
  const missing = required.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

module.exports = config;