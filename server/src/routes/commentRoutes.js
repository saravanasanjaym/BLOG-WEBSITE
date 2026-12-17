const express = require('express');
const { body } = require('express-validator');
const commentController = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.put(
  '/:id',
  protect,
  [body('content').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment must be 1-2000 characters.')],
  validateRequest,
  commentController.updateComment
);

router.delete('/:id', protect, commentController.deleteComment);

module.exports = router;
