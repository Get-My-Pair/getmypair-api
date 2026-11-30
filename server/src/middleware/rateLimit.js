/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : rateLimit.js
 * Description: Login rate limits only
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

const rateLimit = require('express-rate-limit');
const config = require('../config/env');
const { getLocalMobileDigits } = require('../utils/validators');

const isNonProduction = config.NODE_ENV !== 'production';

/**
 * The only rate limit in the API: repeated logins.
 * More than LOGIN_MAX_ATTEMPTS login attempts within LOGIN_WINDOW_MS is blocked.
 * Nothing else (normal app/API traffic, uploads, dashboards) is rate limited.
 */
const LOGIN_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const LOGIN_MAX_ATTEMPTS = 15;

const loginLimitMessage = (message) => ({
  success: false,
  message,
  statusCode: 429,
});

const mobileKey = (prefix, req) => {
  const mobile = getLocalMobileDigits(req.body?.mobile || '');
  return `${prefix}:${mobile || req.ip}`;
};

// Send login OTP – 15 requests per hour per mobile number
const otpSendRateLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  max: LOGIN_MAX_ATTEMPTS,
  message: loginLimitMessage(
    'Too many login attempts. Please try again after an hour.'
  ),
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
  skipSuccessfulRequests: false,
  keyGenerator: (req) => mobileKey('otp-send', req),
  validate: false,
});

/** @deprecated Use otpSendRateLimiter / otpVerifyRateLimiter */
const otpRateLimiter = otpSendRateLimiter;

// Verify login OTP / trusted-device login – 15 failed attempts per hour per mobile
const otpVerifyRateLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  max: LOGIN_MAX_ATTEMPTS,
  message: loginLimitMessage(
    'Too many failed login attempts. Please try again after an hour.'
  ),
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
  skipSuccessfulRequests: true,
  keyGenerator: (req) => mobileKey('otp-verify', req),
  validate: false,
});

/** True only for the email + password login step of a portal (/auth/login). */
const isPortalLoginStep = (req) =>
  String(req.originalUrl || '')
    .split('?')[0]
    .replace(/\/+$/, '')
    .endsWith('/auth/login');

/**
 * Masteradmin / Repairshops / Delivery login — 15 logins per hour per IP.
 * Only the password login step is counted, so OTP verify, resend and
 * forgot-password steps do not use up the 15 logins.
 */
const adminLoginRateLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  max: LOGIN_MAX_ATTEMPTS,
  message: loginLimitMessage(
    'Too many login attempts. Please try again after an hour.'
  ),
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS' || isNonProduction || !isPortalLoginStep(req),
});

module.exports = {
  otpRateLimiter,
  otpSendRateLimiter,
  otpVerifyRateLimiter,
  adminLoginRateLimiter,
};
