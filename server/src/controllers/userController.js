const User = require('../models/User');
const Blog = require('../models/Blog');
const Comment = require('../models/Comment');
const Follow = require('../models/Follow');
const AppError = require('../utils/AppError');
const { deleteFromCloudinary } = require('../config/cloudinary');

const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [
      totalPublished,
      totalDrafts,
      aggStats,
      userBlogs,
      recentFollowers
    ] = await Promise.all([
      Blog.countDocuments({ author: userId, status: 'published' }),
      Blog.countDocuments({ author: userId, status: 'draft' }),
      Blog.aggregate([
        { $match: { author: userId } },
        {
          $group: {
            _id: null,
            totalLikesReceived: { $sum: '$likesCount' },
            totalCommentsReceived: { $sum: '$commentsCount' },
            totalViews: { $sum: '$views' }
          }
        }
      ]),
      Blog.find({ author: userId })
        .select('title slug status likesCount commentsCount views category updatedAt publishedAt coverImage')
        .sort({ updatedAt: -1 })
        .limit(8)
        .lean(),
      Follow.find({ following: userId })
        .populate('follower', 'name avatar bio')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean()
    ]);

    const userBlogIds = await Blog.find({ author: userId }).distinct('_id');
    const recentCommentsReceived = await Comment.find({
      blog: { $in: userBlogIds },
      author: { $ne: userId }
    })
      .populate('author', 'name avatar')
      .populate('blog', 'title slug')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    const totals = aggStats[0] || {
      totalLikesReceived: 0,
      totalCommentsReceived: 0,
      totalViews: 0
    };

    res.status(200).json({
      success: true,
      stats: {
        totalPublished,
        totalDrafts,
        totalLikesReceived: totals.totalLikesReceived,
        totalCommentsReceived: totals.totalCommentsReceived,
        totalViews: totals.totalViews,
        followersCount: req.user.followersCount,
        followingCount: req.user.followingCount
      },
      recentBlogs: userBlogs,
      recentActivity: {
        comments: recentCommentsReceived,
        followers: recentFollowers.filter((f) => f.follower)
      }
    });
  } catch (err) {
    next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, avatar, avatarPublicId } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    if (typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }

    if (typeof bio === 'string') {
      user.bio = bio.trim();
    }

    if (typeof avatar === 'string') {
      if (
        user.avatarPublicId &&
        avatarPublicId !== undefined &&
        avatarPublicId !== user.avatarPublicId
      ) {
        await deleteFromCloudinary(user.avatarPublicId);
      }
      user.avatar = avatar.trim();
      user.avatarPublicId = typeof avatarPublicId === 'string' ? avatarPublicId.trim() : '';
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

const getPublicProfile = async (req, res, next) => {
  try {
    const { id } = req.params;
    const author = await User.findById(id);

    if (!author || author.isSuspended) {
      return next(new AppError('Author profile not found.', 404));
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 9));
    const skip = (page - 1) * limit;

    const [blogs, totalBlogs, isFollowing] = await Promise.all([
      Blog.find({ author: id, status: 'published' })
        .select('-content')
        .populate('author', 'name avatar bio')
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Blog.countDocuments({ author: id, status: 'published' }),
      req.user ? Follow.exists({ follower: req.user._id, following: id }) : Promise.resolve(null)
    ]);

    res.status(200).json({
      success: true,
      author: author.toSafeObject(false),
      isFollowing: Boolean(isFollowing),
      blogs,
      pagination: {
        page,
        limit,
        total: totalBlogs,
        pages: Math.ceil(totalBlogs / limit) || 1
      }
    });
  } catch (err) {
    next(err);
  }
};

const toggleFollow = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user._id.toString()) {
      return next(new AppError('You cannot follow yourself.', 400));
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser || targetUser.isSuspended) {
      return next(new AppError('User not found.', 404));
    }

    const existing = await Follow.findOne({
      follower: req.user._id,
      following: targetId
    });

    let following = false;
    if (existing) {
      await existing.deleteOne();
      following = false;
    } else {
      try {
        await Follow.create({ follower: req.user._id, following: targetId });
        following = true;
      } catch (err) {
        if (err.code === 11000) {
          following = true;
        } else {
          throw err;
        }
      }
    }

    const [followersCount, followingCount] = await Promise.all([
      Follow.countDocuments({ following: targetId }),
      Follow.countDocuments({ follower: req.user._id })
    ]);

    await Promise.all([
      User.findByIdAndUpdate(targetId, { followersCount }),
      User.findByIdAndUpdate(req.user._id, { followingCount })
    ]);

    res.status(200).json({
      success: true,
      following,
      followersCount,
      followingCount
    });
  } catch (err) {
    next(err);
  }
};

const getFollowers = async (req, res, next) => {
  try {
    const { id } = req.params;
    const target = await User.findById(id).select('_id');
    if (!target) {
      return next(new AppError('User not found.', 404));
    }

    const docs = await Follow.find({ following: id })
      .populate('follower', 'name avatar bio followersCount')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      users: docs.map((d) => d.follower).filter(Boolean)
    });
  } catch (err) {
    next(err);
  }
};

const getFollowing = async (req, res, next) => {
  try {
    const { id } = req.params;
    const target = await User.findById(id).select('_id');
    if (!target) {
      return next(new AppError('User not found.', 404));
    }

    const docs = await Follow.find({ follower: id })
      .populate('following', 'name avatar bio followersCount')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      users: docs.map((d) => d.following).filter(Boolean)
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
  updateProfile,
  getPublicProfile,
  toggleFollow,
  getFollowers,
  getFollowing
};
