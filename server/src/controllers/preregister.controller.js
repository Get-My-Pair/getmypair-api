const { success, error: errorResponse } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');
const Preregister = require('../models/preregister.model');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/preregister — public waitlist email capture */
const create = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '')
    .trim()
    .toLowerCase();
  const source = String(req.body?.source || 'apple-store-preregister')
    .trim()
    .slice(0, 80) || 'apple-store-preregister';

  if (!email || !EMAIL_RE.test(email) || email.length > 254) {
    return errorResponse(res, 'Please enter a valid email address.', 400);
  }

  try {
    const row = await Preregister.create({ email, source });
    return success(
      res,
      "You're on the list! We'll email you when we launch on iOS.",
      { id: String(row._id), email: row.email, source: row.source },
      201
    );
  } catch (err) {
    if (err && err.code === 11000) {
      // Already signed up for this source — treat as success so the UI stays friendly.
      return success(res, "You're on the list! We'll email you when we launch on iOS.", {
        email,
        source,
        alreadyRegistered: true,
      });
    }
    throw err;
  }
});

module.exports = { create };
