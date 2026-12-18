const express = require('express');
const controller = require('../controllers/preregister.controller');

const router = express.Router();

/** Public iOS waitlist — POST /api/preregister */
router.post('/', controller.create);

module.exports = router;
