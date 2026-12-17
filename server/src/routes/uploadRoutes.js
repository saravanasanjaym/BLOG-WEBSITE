const express = require('express');
const uploadController = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');
const { uploadMiddleware } = require('../middleware/upload');

const router = express.Router();

router.post('/image', protect, uploadMiddleware.single('image'), uploadController.uploadImage);

module.exports = router;
