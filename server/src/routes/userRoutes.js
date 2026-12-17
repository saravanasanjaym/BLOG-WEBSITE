const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { protect, optionalAuth } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.get('/dashboard', protect, userController.getDashboardStats);
router.put(
  '/profile',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters.'),
    body('bio').optional().trim().isLength({ max: 400 }).withMessage('Bio cannot exceed 400 characters.')
  ],
  validateRequest,
  userController.updateProfile
);

router.get('/:id', optionalAuth, userController.getPublicProfile);
router.post('/:id/follow', protect, userController.toggleFollow);
router.get('/:id/followers', userController.getFollowers);
router.get('/:id/following', userController.getFollowing);

module.exports = router;
