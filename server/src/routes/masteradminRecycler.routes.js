const express = require('express');
<<<<<<< HEAD
const adminMasterAuth = require('../middleware/adminMasterAuth.middleware');
=======
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
>>>>>>> origin/main
const controller = require('../controllers/masteradminRecycler.controller');

const router = express.Router();

/**
 * Masteradmin recycler management (mounted at /api/masteradmin).
<<<<<<< HEAD
 * Needs the same masteradmin token the dashboard gets at login.
 */
router.get('/recyclers', adminMasterAuth, controller.listRecyclers);
router.post('/recyclers', adminMasterAuth, controller.createRecycler);
router.patch('/recyclers/:id', adminMasterAuth, controller.updateRecycler);
router.delete('/recyclers/:id', adminMasterAuth, controller.deleteRecycler);

router.get('/recycler-requests', adminMasterAuth, controller.listRequests);
router.patch('/recycler-requests/:id/allocate', adminMasterAuth, controller.allocateRequest);
router.delete('/recycler-requests/:id', adminMasterAuth, controller.deleteRequest);
=======
 * Every route requires a logged-in user with role `admin`.
 */
const adminOnly = [authMiddleware, roleMiddleware(['admin'])];

router.get('/recyclers', adminOnly, controller.listRecyclers);
router.post('/recyclers', adminOnly, controller.createRecycler);
router.patch('/recyclers/:id', adminOnly, controller.updateRecycler);
router.delete('/recyclers/:id', adminOnly, controller.deleteRecycler);

router.get('/recycler-requests', adminOnly, controller.listRequests);
router.patch('/recycler-requests/:id/allocate', adminOnly, controller.allocateRequest);
router.delete('/recycler-requests/:id', adminOnly, controller.deleteRequest);
>>>>>>> origin/main

module.exports = router;
