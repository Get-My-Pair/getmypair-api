/**
 * Hard-delete a customer account and every owned record in MongoDB.
 * Used by self-serve DELETE /api/auth/account (and can be reused by admin).
 */
const mongoose = require('mongoose');
const User = require('../models/user.model');
const UserProfile = require('../models/userProfile.model');
const CobblerProfile = require('../models/cobblerProfile.model');
const DeliveryProfile = require('../models/deliveryProfile.model');
const AdminProfile = require('../models/adminProfile.model');
const Session = require('../models/session.model');
const AuditLog = require('../models/auditLog.model');
const Article = require('../models/article.model');
const ServiceRequest = require('../models/serviceRequest.model');
const Job = require('../models/job.model');
const Payment = require('../models/payment.model');
const PaymentAudit = require('../models/paymentAudit.model');
const Refund = require('../models/refund.model');
const Invoice = require('../models/invoice.model');
const TrustedDevice = require('../models/trustedDevice.model');
const OTP = require('../models/otp.model');
const OtpLockout = require('../models/otpLockout.model');
const UserNotification = require('../models/userNotification.model');
const SellListing = require('../models/sellListing.model');
const RentListing = require('../models/rentListing.model');
const RentRequest = require('../models/rentRequest.model');
const DonateRequest = require('../models/donateRequest.model');
const ThriftOrder = require('../models/thriftOrder.model');
const DropBoxRequest = require('../models/dropBoxRequest.model');
const logger = require('../utils/logger');

const phoneVariantsFor = (mobile) => {
  const raw = String(mobile || '').trim();
  if (!raw) return [];
  const digits = raw.replace(/\D/g, '');
  return [...new Set([raw, digits, digits.slice(-10), `+91${digits.slice(-10)}`].filter(Boolean))];
};

const deletedCount = (result) =>
  Number(result?.deletedCount ?? result?.n ?? 0);

/**
 * @param {string|import('mongoose').Types.ObjectId} userId
 * @returns {Promise<{ id: string, deleted: Record<string, number> }>}
 */
const deleteUserAccount = async (userId) => {
  const id = String(userId || '').trim();
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error('Invalid user id');
    err.statusCode = 400;
    throw err;
  }

  const userObjectId = new mongoose.Types.ObjectId(id);
  const user = await User.findById(userObjectId);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  const mobile = String(user.mobile || '').trim();
  const phones = phoneVariantsFor(mobile);

  // Optional S3 cleanup for profile / family images (best-effort).
  try {
    const profile = await UserProfile.findOne({ userId: userObjectId }).lean();
    if (profile) {
      const { deleteFileByUrl } = require('../config/storage');
      const urls = [];
      if (profile.profileImage) urls.push(profile.profileImage);
      for (const member of profile.familyMembers || []) {
        if (member?.profileImage) urls.push(member.profileImage);
      }
      await Promise.all(urls.map((url) => deleteFileByUrl(url).catch(() => {})));
    }
  } catch (_) {
    // Non-fatal — DB wipe must continue.
  }

  const ownedArticles = await Article.find({ ownerId: userObjectId }).select('_id').lean();
  const ownedArticleIds = ownedArticles.map((a) => a._id);
  const ownedRentListings = await RentListing.find({ ownerId: userObjectId }).select('_id').lean();
  const ownedRentListingIds = ownedRentListings.map((l) => l._id);

  const [
    userProfiles,
    cobblerProfiles,
    deliveryProfiles,
    adminProfiles,
    sessions,
    auditLogs,
    trustedDevices,
    userNotifications,
    articles,
    serviceRequestsOwned,
    jobsAsCobbler,
    paymentsAsUser,
    paymentsAsCobbler,
    paymentAudits,
    refunds,
    invoices,
    sellListings,
    rentListings,
    rentRequests,
    donateRequests,
    thriftOrders,
  ] = await Promise.all([
    UserProfile.deleteMany({ userId: userObjectId }),
    CobblerProfile.deleteMany({ userId: userObjectId }),
    DeliveryProfile.deleteMany({ userId: userObjectId }),
    AdminProfile.deleteMany({ userId: userObjectId }),
    Session.deleteMany({ userId: userObjectId }),
    AuditLog.deleteMany({ userId: userObjectId }),
    TrustedDevice.deleteMany({ userId: userObjectId }),
    UserNotification.deleteMany({ userId: userObjectId }),
    Article.deleteMany({ ownerId: userObjectId }),
    ServiceRequest.deleteMany({
      $or: [
        { userId: userObjectId },
        ...(ownedArticleIds.length ? [{ articleId: { $in: ownedArticleIds } }] : []),
      ],
    }),
    Job.deleteMany({ cobblerId: userObjectId }),
    Payment.deleteMany({ userId: userObjectId }),
    Payment.deleteMany({ cobblerId: userObjectId }),
    PaymentAudit.deleteMany({ userId: userObjectId }),
    Refund.deleteMany({ userId: userObjectId }),
    Invoice.deleteMany({ userId: userObjectId }),
    SellListing.deleteMany({ ownerId: userObjectId }),
    RentListing.deleteMany({ ownerId: userObjectId }),
    RentRequest.deleteMany({
      $or: [
        { ownerId: userObjectId },
        { renterId: userObjectId },
        ...(ownedRentListingIds.length
          ? [{ listingId: { $in: ownedRentListingIds } }]
          : []),
      ],
    }),
    DonateRequest.deleteMany({ ownerId: userObjectId }),
    ThriftOrder.deleteMany({ userId: userObjectId }),
  ]);

  // Clear this user from other people's service requests (as assigned partner).
  await Promise.all([
    ServiceRequest.updateMany(
      { deliveryPartnerId: userObjectId },
      { $set: { deliveryPartnerId: null, deliveryProfileId: null, pickupAssignedAt: null } }
    ),
    ServiceRequest.updateMany(
      { cobblerId: userObjectId },
      { $set: { cobblerId: null, cobblerProfileId: null, cobblerAssignedAt: null } }
    ),
    ServiceRequest.updateMany(
      { cobblerDeclinedBy: userObjectId },
      { $pull: { cobblerDeclinedBy: userObjectId } }
    ),
  ]);

  let otps = 0;
  let otpLockouts = 0;
  let dropBox = 0;
  let trustedByPhone = 0;
  if (phones.length) {
    otps = deletedCount(await OTP.deleteMany({ phone: { $in: phones } }).catch(() => ({})));
    otpLockouts = deletedCount(
      await OtpLockout.deleteMany({ identifier: { $in: phones } }).catch(() => ({}))
    );
    dropBox = deletedCount(
      await DropBoxRequest.deleteMany({
        $or: [{ phone: { $in: phones } }, { phoneNumber: { $in: phones.map((p) => p.replace(/\D/g, '').slice(-10)) } }],
      }).catch(() => ({}))
    );
    trustedByPhone = deletedCount(
      await TrustedDevice.deleteMany({ mobile: { $in: phones } }).catch(() => ({}))
    );
  }

  await User.findByIdAndDelete(userObjectId);

  const deleted = {
    user: 1,
    userProfiles: deletedCount(userProfiles),
    cobblerProfiles: deletedCount(cobblerProfiles),
    deliveryProfiles: deletedCount(deliveryProfiles),
    adminProfiles: deletedCount(adminProfiles),
    sessions: deletedCount(sessions),
    auditLogs: deletedCount(auditLogs),
    trustedDevices: deletedCount(trustedDevices) + trustedByPhone,
    userNotifications: deletedCount(userNotifications),
    articles: deletedCount(articles),
    serviceRequests: deletedCount(serviceRequestsOwned),
    jobs: deletedCount(jobsAsCobbler),
    payments: deletedCount(paymentsAsUser) + deletedCount(paymentsAsCobbler),
    paymentAudits: deletedCount(paymentAudits),
    refunds: deletedCount(refunds),
    invoices: deletedCount(invoices),
    sellListings: deletedCount(sellListings),
    rentListings: deletedCount(rentListings),
    rentRequests: deletedCount(rentRequests),
    donateRequests: deletedCount(donateRequests),
    thriftOrders: deletedCount(thriftOrders),
    otps,
    otpLockouts,
    dropBoxRequests: dropBox,
  };

  logger.info(`User account fully deleted: ${id}`, { deleted });
  return { id, deleted };
};

module.exports = {
  deleteUserAccount,
};
