const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/stats', adminController.getPlatformStats);
router.get('/users', adminController.getAllUsers);
router.patch('/users/:id', adminController.updateUserAccount);
router.delete('/users/:id', adminController.deleteUserAccount);

router.get('/blogs', adminController.getAllBlogsAdmin);
router.patch('/blogs/:id/status', adminController.moderateBlogStatus);
router.delete('/blogs/:id', adminController.deleteBlogAdmin);

router.get('/reports', adminController.getReports);
router.patch('/reports/:id', adminController.resolveReport);

module.exports = router;
