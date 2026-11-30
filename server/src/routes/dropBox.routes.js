const express = require('express');
const controller = require('../controllers/dropBox.controller');

const router = express.Router();

/**
 * Public Drop Box API (mounted at /api/dropbox) — no login.
 *   POST  /requests               submit photo + name + phone; returns a one-time locationToken
 *   PATCH /requests/:id/location  attach the visitor's location (body: token + lat/lng, or denied)
 */
router.post('/requests', controller.createRequest);
router.patch('/requests/:id/location', controller.saveLocation);

module.exports = router;
