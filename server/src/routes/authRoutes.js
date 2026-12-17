const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Full name must be 2-80 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
    body('password').isLength({ min: 6, max: 128 }).withMessage('Password must be at least 6 characters.'),
    body('confirmPassword').notEmpty().withMessage('Please confirm your password.')
  ],
  validateRequest,
  authController.register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.')
  ],
  validateRequest,
  authController.login
);

router.post('/logout', authController.logout);
router.get('/me', protect, authController.getMe);

router.post(
  '/forgot-password',
  authLimiter,
  [body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email address.')],
  validateRequest,
  authController.forgotPassword
);

router.post(
  '/reset-password/:token',
  authLimiter,
  [
    body('password').isLength({ min: 6, max: 128 }).withMessage('Password must be at least 6 characters.'),
    body('confirmPassword').notEmpty().withMessage('Please confirm your password.')
  ],
  validateRequest,
  authController.resetPassword
);

router.put(
  '/change-password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 6, max: 128 }).withMessage('New password must be at least 6 characters.'),
    body('confirmPassword').notEmpty().withMessage('Please confirm your new password.')
  ],
  validateRequest,
  authController.changePassword
);

module.exports = router;
