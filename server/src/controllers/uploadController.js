const AppError = require('../utils/AppError');
const env = require('../config/env');
const { isCloudinaryConfigured, uploadBufferToCloudinary } = require('../config/cloudinary');
const { hasValidImageSignature } = require('../middleware/upload');

const uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('Please select an image file to upload.', 400));
    }

    if (!hasValidImageSignature(req.file.buffer)) {
      return next(new AppError('Invalid image file signature. Upload a valid JPEG, PNG, WebP, or GIF image.', 400));
    }

    const folderParam = req.query.folder === 'avatars' ? 'inkwell-blog/avatars' : 'inkwell-blog/covers';

    if (isCloudinaryConfigured()) {
      const result = await uploadBufferToCloudinary(req.file.buffer, folderParam);
      return res.status(200).json({
        success: true,
        url: result.secure_url,
        publicId: result.public_id,
        storage: 'cloudinary'
      });
    }

    if (env.nodeEnv === 'production') {
      return next(new AppError('Image storage service (Cloudinary) is not configured.', 503));
    }

    // Non-production fallback when Cloudinary credentials are not yet configured locally
    const base64 = req.file.buffer.toString('base64');
    const dataUrl = `data:${req.file.mimetype};base64,${base64}`;
    return res.status(200).json({
      success: true,
      url: dataUrl,
      publicId: '',
      storage: 'inline-dev'
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadImage
};
