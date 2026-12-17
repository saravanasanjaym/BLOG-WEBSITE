const User = require('../models/User');
const Blog = require('../models/Blog');
const Comment = require('../models/Comment');
const Like = require('../models/Like');
const Follow = require('../models/Follow');
const Report = require('../models/Report');
const AppError = require('../utils/AppError');
const { deleteFromCloudinary } = require('../config/cloudinary');

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getPlatformStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      suspendedUsers,
      totalBlogs,
      publishedBlogs,
      draftBlogs,
      totalComments,
      totalLikes,
      pendingReports
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isSuspended: true }),
      Blog.countDocuments(),
      Blog.countDocuments({ status: 'published' }),
      Blog.countDocuments({ status: 'draft' }),
      Comment.countDocuments(),
      Like.countDocuments(),
      Report.countDocuments({ status: 'pending' })
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        suspendedUsers,
        totalBlogs,
        publishedBlogs,
        draftBlogs,
        totalComments,
        totalLikes,
        pendingReports
      }
    });
  } catch (err) {
    next(err);
  }
};

const getAllUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const { search = '', role = '' } = req.query;

    const filter = {};
    if (role === 'user' || role === 'admin') {
      filter.role = role;
    }
    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name email role avatar bio followersCount followingCount isSuspended createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter)
    ]);

    const blogCounts = await Blog.aggregate([
      { $match: { author: { $in: users.map((u) => u._id) } } },
      { $group: { _id: '$author', count: { $sum: 1 } } }
    ]);
    const countMap = new Map(blogCounts.map((c) => [c._id.toString(), c.count]));

    res.status(200).json({
      success: true,
      users: users.map((u) => ({
        ...u,
        blogsCount: countMap.get(u._id.toString()) || 0
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (err) {
    next(err);
  }
};

const updateUserAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isSuspended, role } = req.body;

    if (id === req.user._id.toString()) {
      return next(new AppError('You cannot modify your own administrator status or suspension.', 400));
    }

    const user = await User.findById(id);
    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    if (typeof isSuspended === 'boolean') {
      user.isSuspended = isSuspended;
    }
    if (role === 'user' || role === 'admin') {
      user.role = role;
    }

    await user.save();

    res.status(200).json({
      success: true,
      user: user.toSafeObject(true)
    });
  } catch (err) {
    next(err);
  }
};

const deleteUserAccount = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (id === req.user._id.toString()) {
      return next(new AppError('You cannot delete your own administrator account.', 400));
    }

    const user = await User.findById(id);
    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    const userBlogs = await Blog.find({ author: id }).select('_id coverPublicId');
    const blogIds = userBlogs.map((b) => b._id);

    for (const b of userBlogs) {
      if (b.coverPublicId) await deleteFromCloudinary(b.coverPublicId);
    }
    if (user.avatarPublicId) {
      await deleteFromCloudinary(user.avatarPublicId);
    }

    await Promise.all([
      Comment.deleteMany({ $or: [{ author: id }, { blog: { $in: blogIds } }] }),
      Like.deleteMany({ $or: [{ user: id }, { blog: { $in: blogIds } }] }),
      Follow.deleteMany({ $or: [{ follower: id }, { following: id }] }),
      Report.deleteMany({ $or: [{ reporter: id }, { blog: { $in: blogIds } }] }),
      Blog.deleteMany({ author: id }),
      user.deleteOne()
    ]);

    res.status(200).json({
      success: true,
      message: 'User and associated content removed.'
    });
  } catch (err) {
    next(err);
  }
};

const getAllBlogsAdmin = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const { search = '', status = 'all' } = req.query;

    const filter = {};
    if (status === 'published' || status === 'draft') {
      filter.status = status;
    }
    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { category: regex }, { tags: regex }];
    }

    const [blogs, total] = await Promise.all([
      Blog.find(filter)
        .select('-content')
        .populate('author', 'name email avatar role isSuspended')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Blog.countDocuments(filter)
    ]);

    res.status(200).json({
      success: true,
      blogs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (err) {
    next(err);
  }
};

const moderateBlogStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (status !== 'published' && status !== 'draft') {
      return next(new AppError('Invalid blog status.', 400));
    }

    const blog = await Blog.findById(id);
    if (!blog) {
      return next(new AppError('Blog not found.', 404));
    }

    blog.status = status;
    if (status === 'published' && !blog.publishedAt) {
      blog.publishedAt = new Date();
    }
    await blog.save();

    res.status(200).json({
      success: true,
      blog
    });
  } catch (err) {
    next(err);
  }
};

const deleteBlogAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const blog = await Blog.findById(id);
    if (!blog) {
      return next(new AppError('Blog not found.', 404));
    }

    if (blog.coverPublicId) {
      await deleteFromCloudinary(blog.coverPublicId);
    }

    await Promise.all([
      Comment.deleteMany({ blog: blog._id }),
      Like.deleteMany({ blog: blog._id }),
      Report.deleteMany({ blog: blog._id }),
      blog.deleteOne()
    ]);

    res.status(200).json({
      success: true,
      message: 'Blog removed by administrator.'
    });
  } catch (err) {
    next(err);
  }
};

const getReports = async (req, res, next) => {
  try {
    const status = req.query.status || 'all';
    const filter = status !== 'all' ? { status } : {};

    const reports = await Report.find(filter)
      .populate({
        path: 'blog',
        select: 'title slug status author',
        populate: { path: 'author', select: 'name email' }
      })
      .populate('reporter', 'name email')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      success: true,
      reports
    });
  } catch (err) {
    next(err);
  }
};

const resolveReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['reviewed', 'dismissed', 'removed'].includes(status)) {
      return next(new AppError('Invalid report resolution status.', 400));
    }

    const report = await Report.findById(id);
    if (!report) {
      return next(new AppError('Report not found.', 404));
    }

    report.status = status;
    report.reviewedBy = req.user._id;
    await report.save();

    if (status === 'removed' && report.blog) {
      await Blog.findByIdAndUpdate(report.blog, { status: 'draft' });
    }

    res.status(200).json({
      success: true,
      report
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getPlatformStats,
  getAllUsers,
  updateUserAccount,
  deleteUserAccount,
  getAllBlogsAdmin,
  moderateBlogStatus,
  deleteBlogAdmin,
  getReports,
  resolveReport
};
