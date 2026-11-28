<<<<<<< HEAD
/**
 * ----------------------------------------------------------------------------
 * Project    : GetMypair
 * File       : cobblerProfile.controller.js
 * Description: Cobbler profile – get, update (auth creates profile), booth, services, tools, KYC, image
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

const CobblerProfile = require('../models/cobblerProfile.model');
const { success, error: errorResponse, notFound } = require('../utils/response');
const logger = require('../utils/logger');
const { uploadFile, deleteFileByUrl } = require('../config/storage');

/**
 * Get Cobbler Profile (own)
 * GET /api/cobbler/profile/me
 */
const getProfile = async (req, res) => {
    try {
        const userId = req.user._id;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        return success(res, 'Cobbler profile retrieved successfully', { profile });
    } catch (err) {
        logger.error(`Get cobbler profile error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update Cobbler Profile (existing row only; profile is created by POST /api/auth/complete-profile)
 * PUT /api/cobbler/profile or PUT /api/cobbler/profile/update
 */
const updateProfile = async (req, res) => {
    try {
        const userId = req.user._id;
        const { name, phone } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (name !== undefined) profile.name = name;
        if (phone !== undefined) profile.phone = phone;

        await profile.save();

        logger.info(`Cobbler profile updated for userId: ${userId}`);
        return success(res, 'Cobbler profile updated successfully', { profile });
    } catch (err) {
        logger.error(`Update cobbler profile error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update Booth Details (Booth name with number, Booth address)
 * PUT /api/cobbler/profile/shop
 */
const updateShopDetails = async (req, res) => {
    try {
        const userId = req.user._id;
        const { shopName, shopAddress } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (shopName !== undefined) profile.shopName = shopName;
        if (shopAddress !== undefined) profile.shopAddress = shopAddress;

        await profile.save();

        logger.info(`Booth details updated for cobbler userId: ${userId}`);
        return success(res, 'Booth details updated successfully', {
            shopName: profile.shopName,
            shopAddress: profile.shopAddress,
        });
    } catch (err) {
        logger.error(`Update booth details error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update Services
 * PUT /api/cobbler/profile/services
 */
const updateServices = async (req, res) => {
    try {
        const userId = req.user._id;
        const { servicesOffered, serviceAreas } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (servicesOffered !== undefined) profile.servicesOffered = servicesOffered;
        if (serviceAreas !== undefined) profile.serviceAreas = serviceAreas;

        await profile.save();

        logger.info(`Services updated for cobbler userId: ${userId}`);
        return success(res, 'Services updated successfully', {
            servicesOffered: profile.servicesOffered,
            serviceAreas: profile.serviceAreas,
        });
    } catch (err) {
        logger.error(`Update services error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update Tools Owned
 * PUT /api/cobbler/profile/tools-owned
 */
const updateToolsOwned = async (req, res) => {
    try {
        const userId = req.user._id;
        const { toolsOwned } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (!Array.isArray(toolsOwned)) {
            return errorResponse(res, 'toolsOwned must be an array', 400);
        }

        profile.toolsOwned = toolsOwned;
        await profile.save();

        logger.info(`Tools owned updated for cobbler userId: ${userId}`);
        return success(res, 'Tools owned updated successfully', {
            toolsOwned: profile.toolsOwned,
        });
    } catch (err) {
        logger.error(`Update tools owned error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update Tools Needed
 * PUT /api/cobbler/profile/tools-needed
 */
const updateToolsNeeded = async (req, res) => {
    try {
        const userId = req.user._id;
        const { toolsNeeded } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (!Array.isArray(toolsNeeded)) {
            return errorResponse(res, 'toolsNeeded must be an array', 400);
        }

        profile.toolsNeeded = toolsNeeded;
        await profile.save();

        logger.info(`Tools needed updated for cobbler userId: ${userId}`);
        return success(res, 'Tools needed updated successfully', {
            toolsNeeded: profile.toolsNeeded,
        });
    } catch (err) {
        logger.error(`Update tools needed error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Upload Profile Image
 * POST /api/cobbler/profile/upload-image
 */
const uploadProfileImage = async (req, res) => {
    try {
        const userId = req.user._id;

        if (!req.file) {
            return errorResponse(res, 'No file uploaded', 400);
        }

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found. Create profile first.');
        }

        const oldImage = profile.profileImage;

        const result = await uploadFile(req.file.buffer, {
            contentType: req.file.mimetype,
            folder: 'getmypair/profiles',
            public_id: `cobbler-${userId}-${Date.now()}`,
            resource_type: 'image',
            transformation: [{ width: 500, height: 500, crop: 'limit', quality: 'auto' }],
        });

        profile.profileImage = result.secure_url;
        await profile.save();

        if (oldImage) {
            deleteFileByUrl(oldImage).catch(() => { });
        }

        logger.info(`Profile image uploaded for cobbler userId: ${userId}`);
        return success(res, 'Profile image uploaded successfully', {
            profileImage: result.secure_url,
            fileKey: result.public_id,
        });
    } catch (err) {
        logger.error(`Upload cobbler profile image error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Upload KYC Document
 * POST /api/cobbler/profile/upload-doc
 */
const uploadKycDoc = async (req, res) => {
    try {
        const userId = req.user._id;
        const { docType } = req.body;

        if (!req.file) {
            return errorResponse(res, 'No file uploaded', 400);
        }

        if (!docType) {
            return errorResponse(res, 'docType is required (aadhaar, pan, voter_id, driving_license, other)', 400);
        }

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found. Create profile first.');
        }

        // Documents must stay legible: larger limit and higher quality than photos.
        const result = await uploadFile(req.file.buffer, {
            contentType: req.file.mimetype,
            folder: 'getmypair/kyc',
            public_id: `kyc-${userId}-${docType}-${Date.now()}`,
            resource_type: 'auto',
            transformation: [{ width: 2500, height: 2500, crop: 'limit', quality: 90 }],
        });

        profile.kycDocs.push({
            docType,
            docUrl: result.secure_url,
            uploadedAt: new Date(),
        });
        await profile.save();

        const addedDoc = profile.kycDocs[profile.kycDocs.length - 1];

        logger.info(`KYC document uploaded for cobbler userId: ${userId}, type: ${docType}`);
        return success(res, 'KYC document uploaded successfully', {
            document: addedDoc,
            fileKey: result.public_id,
            totalDocs: profile.kycDocs.length,
        }, 201);
    } catch (err) {
        logger.error(`Upload KYC doc error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update Bank Details
 * PUT /api/cobbler/profile/bank
 */
const updateBankDetails = async (req, res) => {
    try {
        const userId = req.user._id;
        const { accountHolderName, accountNumber, ifscCode, bankName } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (!profile.bankDetails) {
            profile.bankDetails = {};
        }
        if (accountHolderName !== undefined) profile.bankDetails.accountHolderName = accountHolderName;
        if (accountNumber !== undefined) profile.bankDetails.accountNumber = accountNumber;
        if (ifscCode !== undefined) profile.bankDetails.ifscCode = ifscCode;
        if (bankName !== undefined) profile.bankDetails.bankName = bankName;

        await profile.save();

        logger.info(`Bank details updated for cobbler userId: ${userId}`);
        return success(res, 'Bank details updated successfully', {
            bankDetails: profile.bankDetails,
        });
    } catch (err) {
        logger.error(`Update bank details error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Update online status
 * PUT /api/cobbler/profile/update-status
 */
const updateStatus = async (req, res) => {
    try {
        const userId = req.user._id;
        const { isOnline, lat, lon } = req.body;

        const profile = await CobblerProfile.findOne({ userId });
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        if (typeof isOnline === 'boolean') {
            profile.isOnline = isOnline;
        }

        const hasLatLon = lat !== undefined && lon !== undefined && lat !== null && lon !== null;
        if (hasLatLon) {
            const latNum = Number(lat);
            const lonNum = Number(lon);
            if (!Number.isNaN(latNum) && !Number.isNaN(lonNum)) {
                profile.lastKnownLocation = {
                    type: 'Point',
                    coordinates: [lonNum, latNum],
                    updatedAt: new Date(),
                };
            }
        }

        await profile.save();

        logger.info(
            `Cobbler status updated for userId: ${userId}, isOnline: ${profile.isOnline}, hasLocation: ${hasLatLon}`
        );
        return success(res, 'Status updated successfully', {
            isOnline: profile.isOnline,
            lastKnownLocation: profile.lastKnownLocation || null,
        });
    } catch (err) {
        logger.error(`Update status error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Get Verification Status
 * GET /api/cobbler/profile/verification
 */
const getVerificationStatus = async (req, res) => {
    try {
        const userId = req.user._id;

        const profile = await CobblerProfile.findOne({ userId }).select(
            'verificationStatus kycDocs'
        );
        if (!profile) {
            return notFound(res, 'Cobbler profile not found');
        }

        return success(res, 'Verification status retrieved successfully', {
            verificationStatus: profile.verificationStatus,
            kycDocsCount: profile.kycDocs.length,
            kycDocs: profile.kycDocs,
        });
    } catch (err) {
        logger.error(`Get verification status error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

/**
 * Get nearby cobblers
 * GET /api/cobbler/profile/nearby?lat=..&lng=..&radiusKm=..
 */
const getNearbyCobblers = async (req, res) => {
    try {
        const lat = Number(req.query.lat);
        const lng = Number(req.query.lng);
        const radiusKmRaw = req.query.radiusKm;
        const radiusKm = radiusKmRaw === undefined ? 5 : Number(radiusKmRaw);

        if (Number.isNaN(lat) || Number.isNaN(lng)) {
            return errorResponse(res, 'lat and lng query params are required numbers', 400);
        }

        if (Number.isNaN(radiusKm) || radiusKm < 0 || radiusKm > 150) {
            return errorResponse(res, 'radiusKm must be a number between 0 and 150', 400);
        }

        const maxDistanceMeters = radiusKm * 1000;

        const cobblers = await CobblerProfile.aggregate([
            {
                $geoNear: {
                    near: {
                        type: 'Point',
                        coordinates: [lng, lat],
                    },
                    distanceField: 'distanceMeters',
                    key: 'lastKnownLocation',
                    maxDistance: maxDistanceMeters,
                    spherical: true,
                    query: {
                        isOnline: true,
                        'lastKnownLocation.type': 'Point',
                    },
                },
            },
            {
                $project: {
                    _id: 1,
                    userId: 1,
                    name: 1,
                    phone: 1,
                    profileImage: 1,
                    shopName: 1,
                    shopAddress: 1,
                    servicesOffered: 1,
                    serviceAreas: 1,
                    verificationStatus: 1,
                    isOnline: 1,
                    lastKnownLocation: 1,
                    distanceMeters: 1,
                },
            },
            { $sort: { distanceMeters: 1 } },
            { $limit: 200 },
        ]);

        return success(res, 'Nearby cobblers retrieved successfully', {
            cobblers,
            meta: {
                lat,
                lng,
                radiusKm,
                count: cobblers.length,
            },
        });
    } catch (err) {
        logger.error(`Get nearby cobblers error: ${err.message}`);
        return errorResponse(res, err.message, 500);
    }
};

module.exports = {
    getProfile,
    updateProfile,
    updateShopDetails,
    updateServices,
    updateToolsOwned,
    updateToolsNeeded,
    updateBankDetails,
    updateStatus,
    uploadProfileImage,
    uploadKycDoc,
    getVerificationStatus,
    getNearbyCobblers,
=======
const { success, error: errorResponse } = require('../utils/response');

/**
 * GET /api/cobbler/profile/nearby
 * Customer discovery: list cobblers within radius (placeholder until Cobbler store exists).
 */
const getNearby = async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radiusKm = parseFloat(req.query.radiusKm);

    if (Number.isNaN(lat) || Number.isNaN(lng) || Number.isNaN(radiusKm)) {
      return errorResponse(res, 'Invalid lat, lng, or radiusKm query parameters', 400);
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return errorResponse(res, 'Coordinates out of range', 400);
    }
    if (radiusKm <= 0 || radiusKm > 500) {
      return errorResponse(res, 'radiusKm must be greater than 0 and at most 500', 400);
    }

    // When a Cobbler model / geo index exists, filter by distance here.
    return success(res, 'Nearby cobblers retrieved', {
      cobblers: [],
      lat,
      lng,
      radiusKm,
    });
  } catch (err) {
    return errorResponse(res, err.message || 'Failed to load nearby cobblers', 500);
  }
};

module.exports = {
  getNearby,
>>>>>>> origin/main
};
