/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : auth.routes.js
 * Description: Auth routes – send-otp, verify-otp, complete-profile, refresh-token, logout, me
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

const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const sessionController = require('../controllers/session.controller');
const authMiddleware = require('../middleware/auth.middleware');
const {
  sendOTPValidation,
  verifyOTPValidation,
  loginTrustedDeviceValidation,
  completeProfileValidation,
  refreshTokenValidation,
<<<<<<< HEAD
  logoutValidation,
=======
>>>>>>> origin/main
  updateLanguageValidation,
} = require('../validations/auth.validation');
const {
  otpSendRateLimiter,
  otpVerifyRateLimiter,
} = require('../middleware/rateLimit');
const { requireAppSource } = require('../middleware/appSource.middleware');

router.post('/send-otp', sendOTPValidation, otpSendRateLimiter, authController.sendOTP);
router.post('/verify-otp', verifyOTPValidation, otpVerifyRateLimiter, authController.verifyOTP);
router.post(
  '/login-trusted-device',
  loginTrustedDeviceValidation,
  otpVerifyRateLimiter,
  authController.loginWithTrustedDevice
);
router.post('/complete-profile', requireAppSource, completeProfileValidation, authController.completeProfile);
router.post('/refresh-token', refreshTokenValidation, authController.refreshToken);
router.post('/logout', authMiddleware, logoutValidation, authController.logout);

// Manage devices (active sessions)
router.get('/sessions', authMiddleware, sessionController.listUserSessions);
router.delete('/sessions/:sessionId', authMiddleware, sessionController.revokeSession);

router.get('/me', authMiddleware, authController.getCurrentUser);
router.get('/languages', authController.getSupportedLanguages);
router.put('/language', authMiddleware, updateLanguageValidation, authController.updatePreferredLanguage);

/**
 * @swagger
 * /api/auth/language:
 *   put:
 *     summary: Update user preferred language
 *     description: Update the authenticated user's preferred language for localized content.
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - preferredLanguage
 *             properties:
 *               preferredLanguage:
 *                 type: string
 *                 enum: [en, kn, ta, hi, te]
 *                 example: "kn"
 *     responses:
 *       200:
 *         description: Language preference updated
 *       401:
 *         description: Unauthorized
 */
router.put('/language', authMiddleware, updateLanguageValidation, authController.updateLanguage);

module.exports = router;
