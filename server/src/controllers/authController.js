const crypto = require('crypto');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken, getCookieOptions } = require('../utils/jwt');
const { sendEmail, isSmtpConfigured } = require('../utils/email');
const env = require('../config/env');

const sendAuthResponse = (res, user, statusCode = 200) => {
  const token = signToken(user._id);
  res.cookie('inkwell_token', token, getCookieOptions());
  res.status(statusCode).json({
    success: true,
    token,
    user: user.toSafeObject(true)
  });
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword, avatar, avatarPublicId, bio } = req.body;

    if (password !== confirmPassword) {
      return next(new AppError('Passwords do not match.', 400));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'user', // Strictly enforce non-privileged role on self-registration
      avatar: typeof avatar === 'string' ? avatar.trim() : '',
      avatarPublicId: typeof avatarPublicId === 'string' ? avatarPublicId.trim() : '',
      bio: typeof bio === 'string' ? bio.trim() : ''
    });

    sendAuthResponse(res, user, 201);
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid email or password.', 401));
    }

    if (user.isSuspended) {
      return next(new AppError('Your account has been suspended. Please contact an administrator.', 403));
    }

    sendAuthResponse(res, user, 200);
  } catch (err) {
    next(err);
  }
};

const logout = (req, res) => {
  res.clearCookie('inkwell_token', {
    ...getCookieOptions(),
    maxAge: 0
  });
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.'
  });
};

const getMe = (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toSafeObject(true)
  });
};

const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, password reset instructions have been sent.'
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const clientBase = env.clientUrls[0] || 'http://localhost:5173';
    const resetUrl = `${clientBase}/reset-password/${rawToken}`;

    let emailResult = { sent: false };
    try {
      emailResult = await sendEmail({
        to: user.email,
        subject: 'Inkwell Password Reset Request',
        text: `Reset your Inkwell password using this link (expires in 15 minutes): ${resetUrl}`,
        html: `<p>You requested a password reset for your Inkwell account.</p><p><a href="${resetUrl}">Reset Password</a></p><p>This link expires in 15 minutes.</p>`
      });
    } catch (emailErr) {
      console.warn('Password reset email send error:', emailErr.message);
    }

    const payload = {
      success: true,
      message: 'If an account with that email exists, password reset instructions have been sent.'
    };

    if (env.nodeEnv !== 'production' && !isSmtpConfigured()) {
      payload.devResetToken = rawToken;
      payload.devResetUrl = resetUrl;
      payload.emailSent = emailResult.sent;
    }

    res.status(200).json(payload);
  } catch (err) {
    next(err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      return next(new AppError('Passwords do not match.', 400));
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() }
    }).select('+resetPasswordToken +resetPasswordExpire');

    if (!user) {
      return next(new AppError('Reset link is invalid or has expired.', 400));
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    sendAuthResponse(res, user, 200);
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (newPassword !== confirmPassword) {
      return next(new AppError('New passwords do not match.', 400));
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return next(new AppError('Current password is incorrect.', 400));
    }

    user.password = newPassword;
    await user.save();

    sendAuthResponse(res, user, 200);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword
};
