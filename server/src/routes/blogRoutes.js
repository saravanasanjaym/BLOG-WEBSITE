const express = require('express');
const { body } = require('express-validator');
const blogController = require('../controllers/blogController');
const commentController = require('../controllers/commentController');
const { protect, optionalAuth } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

// Discovery & personal lists (must appear before /:idOrSlug)
router.get('/', optionalAuth, blogController.getBlogs);
router.get('/categories', blogController.getCategoriesAndTags);
router.get('/suggestions', blogController.getSearchSuggestions);
router.get('/my', protect, blogController.getMyBlogs);

// Comments nested under blog
router.get('/:blogId/comments', optionalAuth, commentController.getBlogComments);
router.post(
  '/:blogId/comments',
  protect,
  [body('content').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment must be 1-2000 characters.')],
  validateRequest,
  commentController.addComment
);

// Single blog by id or slug
router.get('/:idOrSlug', optionalAuth, blogController.getBlogByIdOrSlug);

// Create, update, delete
router.post(
  '/',
  protect,
  [
    body('title').trim().isLength({ min: 3, max: 180 }).withMessage('Title must be 3-180 characters.'),
    body('description')
      .trim()
      .isLength({ min: 10, max: 500 })
      .withMessage('Description must be 10-500 characters.'),
    body('content').notEmpty().withMessage('Blog content is required.'),
    body('category').optional().trim().isLength({ min: 2, max: 60 }).withMessage('Invalid category.')
  ],
  validateRequest,
  blogController.createBlog
);

router.put(
  '/:id',
  protect,
  [
    body('title').optional().trim().isLength({ min: 3, max: 180 }).withMessage('Title must be 3-180 characters.'),
    body('description')
      .optional()
      .trim()
      .isLength({ min: 10, max: 500 })
      .withMessage('Description must be 10-500 characters.'),
    body('category').optional().trim().isLength({ min: 2, max: 60 }).withMessage('Invalid category.')
  ],
  validateRequest,
  blogController.updateBlog
);

router.delete('/:id', protect, blogController.deleteBlog);

// Social interactions
router.post('/:id/like', protect, blogController.toggleLike);
router.post(
  '/:id/report',
  protect,
  [
    body('reason')
      .isIn(['spam', 'harassment', 'misinformation', 'copyright', 'inappropriate', 'other'])
      .withMessage('Please select a valid report reason.'),
    body('details').optional().trim().isLength({ max: 1000 }).withMessage('Details too long.')
  ],
  validateRequest,
  blogController.reportBlog
);

module.exports = router;
