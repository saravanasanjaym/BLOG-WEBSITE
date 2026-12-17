const Blog = require('../models/Blog');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');

const getBlogComments = async (req, res, next) => {
  try {
    const { blogId } = req.params;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const blog = await Blog.findById(blogId);
    if (!blog) {
      return next(new AppError('Blog not found.', 404));
    }

    const isAuthorOrAdmin =
      req.user && (blog.author.equals(req.user._id) || req.user.role === 'admin');
    if (blog.status !== 'published' && !isAuthorOrAdmin) {
      return next(new AppError('Blog not found.', 404));
    }

    const [comments, total] = await Promise.all([
      Comment.find({ blog: blogId })
        .populate('author', 'name avatar bio')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Comment.countDocuments({ blog: blogId })
    ]);

    res.status(200).json({
      success: true,
      comments,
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

const addComment = async (req, res, next) => {
  try {
    const { blogId } = req.params;
    const { content } = req.body;

    const blog = await Blog.findById(blogId);
    if (!blog || blog.status !== 'published') {
      return next(new AppError('Published blog not found.', 404));
    }

    const comment = await Comment.create({
      blog: blogId,
      author: req.user._id,
      content: content.trim()
    });

    const commentsCount = await Comment.countDocuments({ blog: blogId });
    await Blog.findByIdAndUpdate(blogId, { commentsCount });

    const populated = await Comment.findById(comment._id).populate('author', 'name avatar bio');

    res.status(201).json({
      success: true,
      comment: populated,
      commentsCount
    });
  } catch (err) {
    next(err);
  }
};

const updateComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    const comment = await Comment.findById(id);
    if (!comment) {
      return next(new AppError('Comment not found.', 404));
    }

    if (!comment.author.equals(req.user._id)) {
      return next(new AppError('You can only edit your own comments.', 403));
    }

    comment.content = content.trim();
    comment.isEdited = true;
    await comment.save();

    const populated = await Comment.findById(comment._id).populate('author', 'name avatar bio');

    res.status(200).json({
      success: true,
      comment: populated
    });
  } catch (err) {
    next(err);
  }
};

const deleteComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const comment = await Comment.findById(id);
    if (!comment) {
      return next(new AppError('Comment not found.', 404));
    }

    const isOwner = comment.author.equals(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return next(new AppError('You are not authorized to delete this comment.', 403));
    }

    const blogId = comment.blog;
    await comment.deleteOne();

    const commentsCount = await Comment.countDocuments({ blog: blogId });
    await Blog.findByIdAndUpdate(blogId, { commentsCount });

    res.status(200).json({
      success: true,
      message: 'Comment deleted.',
      commentsCount
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getBlogComments,
  addComment,
  updateComment,
  deleteComment
};
