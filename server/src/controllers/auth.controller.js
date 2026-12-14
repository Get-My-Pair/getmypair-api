/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : auth.controller.js
 * Description: Auth endpoints – send OTP, verify OTP, complete profile, refresh, logout, me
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

const authService = require('../services/auth.service');
const { success, error: errorResponse } = require('../utils/response');
const { t } = require('../utils/i18n');
const logger = require('../utils/logger');
const User = require('../models/user.model');
const { getRoleFromAppSource } = require('../config/roles');
const { getAppSourceHeader } = require('../middleware/appSource.middleware');
const { resolveClientPlatform } = require('../utils/clientPlatform');

/**
 * Send OTP to mobile number
 * POST /api/auth/send-otp
 */
const sendOTP = async (req, res) => {
  try {
    const { mobile } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    const rawAppSource = getAppSourceHeader(req) || 'USER_APP';
    const appSource = String(rawAppSource).trim().toUpperCase();

    // Normalize mobile (match auth.service sendOTP logic)
    let normalizedMobile = mobile;
    if (mobile) {
      const raw = String(mobile).trim();
      if (raw.startsWith('+')) {
        normalizedMobile = raw;
      } else {
        const digits = raw.replace(/\D/g, '');
        if (digits.length === 10) normalizedMobile = `+91${digits}`;
        else if (digits.length === 12 && digits.startsWith('91')) {
          normalizedMobile = `+${digits}`;
        } else {
          normalizedMobile = `+91${digits}`;
        }
      }
    }

    // If this mobile already belongs to a user with a different app role,
    // block OTP and show a clear error instead of creating a conflicting account.
    // Example: number already used in Cobbler app, now trying to register in User app.
    if (mobile) {
      let existingUser = await User.findOne({ mobile: normalizedMobile }).populate('role');
      if (!existingUser && mobile !== normalizedMobile) {
        existingUser = await User.findOne({ mobile }).populate('role');
      }

      if (existingUser) {
        let existingRoleName = existingUser.role?.name || existingUser.role;
        if (existingRoleName && typeof existingRoleName === 'object') {
          existingRoleName = existingRoleName.name;
        }
        existingRoleName = existingRoleName
          ? String(existingRoleName).trim().toUpperCase()
          : null;

        let desiredRoleName = null;
        try {
          desiredRoleName = getRoleFromAppSource(appSource);
        } catch (_) {
          desiredRoleName = null;
        }
        if (desiredRoleName) {
          desiredRoleName = String(desiredRoleName).trim().toUpperCase();
        }

        // If the existing role is different from the role implied by this app,
        // do not generate OTP – inform the user that this mobile is already registered.
        if (existingRoleName && desiredRoleName && existingRoleName !== desiredRoleName) {
          return errorResponse(
            res,
            'This mobile number is already registered in another GetMyPair app (user or cobbler). Please use a different number.',
            400
          );
        }
      }
    }

    const clientPlatform = resolveClientPlatform(req);
    const androidSmsHash = String(req.body.androidSmsHash || '').trim();
    const result = await authService.sendOTP(
      mobile,
      ipAddress,
      userAgent,
      clientPlatform,
      androidSmsHash
    );

    const responseData = {
      expiresIn: result.expiresIn,
    };
    // Web Dev OTP only: include OTP for Flutter web popup. Android never gets this.
    if (result.otp) {
      responseData.otp = String(result.otp);
    }

    return success(res, 'OTP sent successfully', responseData);
  } catch (err) {
    const AuditLog = require('../models/auditLog.model');
    // Log failed OTP send attempt
    await AuditLog.createLog({
      action: 'otp-generate',
      resource: 'otp',
      status: 'failure',
      errorMessage: err.message,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent') || 'unknown',
      details: { mobile: req.body.mobile },
    });
    logger.error(`Send OTP error: ${err.message}`);
    return errorResponse(res, err.message, err.statusCode || 400);
  }
};

/**
 * Verify OTP and check if user exists
 * POST /api/auth/verify-otp
 */
const verifyOTP = async (req, res) => {
  try {
    const { mobile, otp, deviceId } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    const deviceInfo = req.get('device-info') || 'mobile';

    const result = await authService.verifyOTP(
      mobile,
      otp,
      ipAddress,
      userAgent,
      deviceInfo,
      String(deviceId || '').trim()
    );

    if (result.isExistingUser) {
      // Existing user - Login successful
      const payload = {
        user: result.user,
        tokens: result.tokens,
      };
      if (result.deviceAuth) {
        payload.deviceAuth = result.deviceAuth;
      }
      return success(res, 'Login successful', payload);
    } else {
      // New user - Profile completion required
      return success(res, t('complete_profile', req.locale), {
        requiresProfileCompletion: true,
        mobile: mobile,
      });
    }
  } catch (err) {
    const AuditLog = require('../models/auditLog.model');
    // Log failed OTP verification attempt (if not already logged in service)
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    await AuditLog.createLog({
      action: 'otp-verify',
      resource: 'otp',
      status: 'failure',
      errorMessage: err.message,
      ipAddress,
      userAgent,
      details: { mobile: req.body.mobile },
    });
    logger.error(`Verify OTP error: ${err.message}`);
    return errorResponse(res, err.message, err.statusCode || 400);
  }
};

/**
 * POST /api/auth/login-trusted-device
 * Disabled: OTP is mandatory for every mobile login.
 */
const loginWithTrustedDevice = async (req, res) => {
  try {
    await authService.loginWithTrustedDevice();
  } catch (err) {
    logger.error(`Trusted device login error: ${err.message}`);
    return errorResponse(res, err.message, err.statusCode || 401, err.code);
  }
};

/**
 * Complete profile and create user account
 * POST /api/auth/complete-profile
 * Headers: X-App-Source (USER_APP, COBBER_APP, etc.), X-App-Version (optional)
 * Body may include optional location: { lat, lng, address }
 */
const completeProfile = async (req, res) => {
  try {
    const { mobile, name, dateOfBirth, gender, location, householdType, deviceId } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    const deviceInfo = req.get('device-info') || 'mobile';
    const appSource = req.appSource || req.get('X-App-Source') || req.get('X-App');
    const appVersion = req.get('X-App-Version') || '';

    logger.info(`Complete profile: mobile=${mobile}, appSource=${appSource}, appVersion=${appVersion}`);

    const result = await authService.completeProfile(
      mobile,
      name,
      dateOfBirth,
      gender,
      ipAddress,
      userAgent,
      deviceInfo,
      appSource,
      location,
      householdType,
      String(deviceId || '').trim()
    );

    const payload = {
      user: result.user,
      tokens: result.tokens,
    };
    if (result.deviceAuth) {
      payload.deviceAuth = result.deviceAuth;
    }
    return success(res, 'Profile completed successfully. Login successful.', payload, 201);
  } catch (err) {
    const AuditLog = require('../models/auditLog.model');
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    // Log failed profile completion (if not already logged in service)
    await AuditLog.createLog({
      action: 'register',
      resource: 'user',
      status: 'failure',
      errorMessage: err.message,
      ipAddress,
      userAgent,
      details: { mobile: req.body.mobile, name: req.body.name },
    });
    logger.error(`Complete profile error: ${err.message}`);
    logger.error(`Request body: ${JSON.stringify(req.body)}`);
    const message = /invalid app source/i.test(err.message)
      ? 'Invalid application identifier'
      : err.message;
    return errorResponse(res, message, 400);
  }
};

/**
 * Refresh access token
 * POST /api/auth/refresh-token
 */
const refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';

    // Defense in depth (validation also requires this) — always 401 so clients
    // can clear the local session instead of treating it as a soft error.
    if (!refreshToken || !String(refreshToken).trim()) {
      return errorResponse(res, 'Invalid or expired refresh token', 401);
    }

    const tokenService = require('../services/token.service');
    const AuditLog = require('../models/auditLog.model');
    
    const result = await tokenService.refreshAccessToken(refreshToken);

    // Log token refresh
    await AuditLog.createLog({
      userId: result.userId,
      action: 'token-refresh',
      resource: 'session',
      status: 'success',
      ipAddress,
      userAgent,
    });

    return success(res, t('token_refreshed', req.locale), {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    const AuditLog = require('../models/auditLog.model');
    
    // Log failed token refresh
    await AuditLog.createLog({
      action: 'token-refresh',
      resource: 'session',
      status: 'failure',
      errorMessage: err.message,
      ipAddress,
      userAgent,
    });
    
    logger.error(`Refresh token error: ${err.message}`);
    return errorResponse(res, err.message, 401);
  }
};

/**
 * Logout user
 * POST /api/auth/logout
 */
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    const userId = req.user?._id;

    if (!refreshToken || !String(refreshToken).trim()) {
      return errorResponse(res, 'Refresh token is required', 400);
    }

    const tokenService = require('../services/token.service');
    const AuditLog = require('../models/auditLog.model');

    await tokenService.revokeSession(refreshToken);

    // Log logout
    await AuditLog.createLog({
      userId,
      action: 'logout',
      resource: 'auth',
      status: 'success',
      ipAddress,
      userAgent,
    });

    return success(res, t('logout_success', req.locale));
  } catch (err) {
    logger.error(`Logout error: ${err.message}`);
    return errorResponse(res, err.message, 500);
  }
};

/**
 * Get current user profile
 * GET /api/auth/me
 */
const getCurrentUser = async (req, res) => {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent') || 'unknown';
    
    const user = await authService.getCurrentUser(req.user._id, ipAddress, userAgent);

    return success(res, t('user_retrieved', req.locale), {
      user,
    });
  } catch (err) {
    logger.error(`Get current user error: ${err.message}`);
    return errorResponse(res, err.message, 404);
  }
};

/**
 * Update preferred language (English or Kannada)
 * PUT /api/auth/language
 */
const updatePreferredLanguage = async (req, res) => {
  try {
    const { preferredLanguage } = req.body;
    const user = await authService.updatePreferredLanguage(
      req.user._id,
      preferredLanguage
    );

    return success(res, 'Language updated successfully', { user });
  } catch (err) {
    logger.error(`Update language error: ${err.message}`);
    const status = err.message === 'User not found' ? 404 : 400;
    return errorResponse(res, err.message, status);
  }
};

/**
 * Get supported Cobbler app languages (public)
 * GET /api/auth/languages
 */
const getSupportedLanguages = async (req, res) => {
  try {
    const languages = authService.getSupportedLanguages();
    return success(res, 'Supported languages retrieved', { languages });
  } catch (err) {
    logger.error(`Get supported languages error: ${err.message}`);
    return errorResponse(res, err.message, 500);
  }
};

/**
 * Permanently delete the authenticated user's account.
 * DELETE /api/auth/account
 */
const deleteAccount = async (req, res) => {
  try {
    const userId = req.user._id;
    const { deleteUserAccount } = require('../services/accountDeletion.service');
    const AuditLog = require('../models/auditLog.model');

    await AuditLog.createLog({
      userId,
      action: 'account-delete',
      resource: 'user',
      status: 'success',
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.get('user-agent') || 'unknown',
    }).catch(() => {});

    const result = await deleteUserAccount(userId);
    return success(res, 'Account deleted successfully', result);
  } catch (err) {
    logger.error(`Delete account error: ${err.message}`);
    return errorResponse(res, err.message, err.statusCode || 500);
  }
};

module.exports = {
  sendOTP,
  verifyOTP,
  loginWithTrustedDevice,
  completeProfile,
  refreshToken,
  logout,
  getCurrentUser,
  updatePreferredLanguage,
  getSupportedLanguages,
  deleteAccount,
};
