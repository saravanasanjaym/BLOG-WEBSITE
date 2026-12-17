const mongoose = require('mongoose');
const Blog = require('../models/Blog');
const User = require('../models/User');
const Comment = require('../models/Comment');
const Like = require('../models/Like');
const Follow = require('../models/Follow');
const Report = require('../models/Report');
const AppError = require('../utils/AppError');
const { sanitizeBlogHtml, calculateReadingTime } = require('../utils/sanitize');
const { generateUniqueSlug } = require('../utils/slugify');
const { deleteFromCloudinary } = require('../config/cloudinary');

const DEFAULT_CATEGORIES = [
  'Technology',
  'Design',
  'Engineering',
  'Product',
  'AI & Data',
  'Career',
  'Lifestyle',
  'Tutorials'
];

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeTags = (rawTags) => {
  if (!rawTags) return [];
  const arr = Array.isArray(rawTags)
    ? rawTags
    : String(rawTags)
        .split(',')
        .map((t) => t.trim());
  return [...new Set(arr.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 10);
};

const getBlogs = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 9));
    const skip = (page - 1) * limit;
    const { search = '', category = '', tag = '', author = '', sort = 'latest' } = req.query;

    const filter = { status: 'published' };

    if (category && category.toLowerCase() !== 'all') {
      filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
    }

    if (tag && tag.trim()) {
      filter.tags = tag.trim().toLowerCase();
    }

    if (author && mongoose.Types.ObjectId.isValid(author)) {
      filter.author = author;
    }

    if (search && search.trim()) {
      const safeTerm = escapeRegex(search.trim());
      const regex = new RegExp(safeTerm, 'i');
      const matchingAuthors = await User.find({ name: regex }).select('_id').limit(25);
      const authorIds = matchingAuthors.map((u) => u._id);

      filter.$or = [
        { title: regex },
        { description: regex },
        { content: regex },
        { tags: regex },
        ...(authorIds.length > 0 ? [{ author: { $in: authorIds } }] : [])
      ];
    }

    let sortSpec = { publishedAt: -1, createdAt: -1 };
    if (sort === 'popular') {
      sortSpec = { likesCount: -1, views: -1, publishedAt: -1 };
    } else if (sort === 'oldest') {
      sortSpec = { publishedAt: 1, createdAt: 1 };
    }

    const [blogs, total] = await Promise.all([
      Blog.find(filter)
        .select('-content')
        .populate('author', 'name avatar bio')
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .lean(),
      Blog.countDocuments(filter)
    ]);

    let likedBlogIds = new Set();
    if (req.user && blogs.length > 0) {
      const likes = await Like.find({
        user: req.user._id,
        blog: { $in: blogs.map((b) => b._id) }
      }).select('blog');
      likedBlogIds = new Set(likes.map((l) => l.blog.toString()));
    }

    const enrichedBlogs = blogs.map((blog) => ({
      ...blog,
      isLiked: likedBlogIds.has(blog._id.toString())
    }));

    res.status(200).json({
      success: true,
      blogs: enrichedBlogs,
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

const getCategoriesAndTags = async (req, res, next) => {
  try {
    const [categoryAgg, tagAgg] = await Promise.all([
      Blog.aggregate([
        { $match: { status: 'published' } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } }
      ]),
      Blog.aggregate([
        { $match: { status: 'published' } },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 15 }
      ])
    ]);

    const countMap = new Map(categoryAgg.map((c) => [c._id, c.count]));
    const allNames = [...new Set([...DEFAULT_CATEGORIES, ...categoryAgg.map((c) => c._id)])];
    const categories = allNames.map((name) => ({
      name,
      count: countMap.get(name) || 0
    }));

    res.status(200).json({
      success: true,
      categories,
      popularTags: tagAgg.map((t) => ({ name: t._id, count: t.count }))
    });
  } catch (err) {
    next(err);
  }
};

const getSearchSuggestions = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.status(200).json({ success: true, suggestions: [] });
    }

    const regex = new RegExp(escapeRegex(q), 'i');
    const [blogs, authors] = await Promise.all([
      Blog.find({
        status: 'published',
        $or: [{ title: regex }, { tags: regex }]
      })
        .select('title slug category')
        .sort({ likesCount: -1, publishedAt: -1 })
        .limit(5)
        .lean(),
      User.find({ name: regex, isSuspended: false })
        .select('name avatar')
        .limit(3)
        .lean()
    ]);

    const suggestions = [
      ...blogs.map((b) => ({
        type: 'blog',
        id: b._id,
        slug: b.slug,
        label: b.title,
        meta: b.category
      })),
      ...authors.map((a) => ({
        type: 'author',
        id: a._id,
        label: a.name,
        avatar: a.avatar,
        meta: 'Author'
      }))
    ];

    res.status(200).json({
      success: true,
      suggestions
    });
  } catch (err) {
    next(err);
  }
};

const getMyBlogs = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const { status = 'all', search = '' } = req.query;

    const filter = { author: req.user._id };
    if (status === 'published' || status === 'draft') {
      filter.status = status;
    }
    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    }

    const [blogs, total] = await Promise.all([
      Blog.find(filter)
        .select('-content')
        .sort({ updatedAt: -1 })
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

const getBlogByIdOrSlug = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const query = mongoose.Types.ObjectId.isValid(idOrSlug)
      ? { _id: idOrSlug }
      : { slug: idOrSlug.toLowerCase() };

    const blog = await Blog.findOne(query).populate(
      'author',
      'name avatar bio role followersCount followingCount createdAt'
    );

    if (!blog) {
      return next(new AppError('Blog post not found.', 404));
    }

    const isOwner = req.user && blog.author && blog.author._id.equals(req.user._id);
    const isAdmin = req.user && req.user.role === 'admin';

    if (blog.status !== 'published' && !isOwner && !isAdmin) {
      return next(new AppError('This draft is private and cannot be viewed.', 403));
    }

    if (blog.status === 'published') {
      await Blog.updateOne({ _id: blog._id }, { $inc: { views: 1 } });
      blog.views += 1;
    }

    let isLiked = false;
    let isFollowingAuthor = false;
    if (req.user) {
      const [likeDoc, followDoc] = await Promise.all([
        Like.exists({ blog: blog._id, user: req.user._id }),
        blog.author
          ? Follow.exists({ follower: req.user._id, following: blog.author._id })
          : Promise.resolve(null)
      ]);
      isLiked = Boolean(likeDoc);
      isFollowingAuthor = Boolean(followDoc);
    }

    const relatedBlogs = await Blog.find({
      _id: { $ne: blog._id },
      status: 'published',
      category: blog.category
    })
      .select('title slug description coverImage category readingTime likesCount commentsCount publishedAt author')
      .populate('author', 'name avatar')
      .sort({ publishedAt: -1 })
      .limit(3)
      .lean();

    res.status(200).json({
      success: true,
      blog: {
        ...blog.toObject(),
        isLiked,
        isFollowingAuthor
      },
      relatedBlogs
    });
  } catch (err) {
    next(err);
  }
};

const createBlog = async (req, res, next) => {
  try {
    const { title, description, content, coverImage, coverPublicId, category, tags, status } = req.body;

    const cleanContent = sanitizeBlogHtml(content);
    if (!cleanContent || !cleanContent.replace(/<[^>]+>/g, '').trim()) {
      return next(new AppError('Blog content cannot be empty.', 400));
    }

    const blogStatus = status === 'published' ? 'published' : 'draft';
    const slug = await generateUniqueSlug(Blog, title);
    const readingTime = calculateReadingTime(cleanContent);
    const normalizedTags = normalizeTags(tags);

    const blog = await Blog.create({
      title: title.trim(),
      slug,
      description: description.trim(),
      content: cleanContent,
      coverImage: typeof coverImage === 'string' ? coverImage.trim() : '',
      coverPublicId: typeof coverPublicId === 'string' ? coverPublicId.trim() : '',
      author: req.user._id,
      category: (category && category.trim()) || 'Technology',
      tags: normalizedTags,
      status: blogStatus,
      readingTime,
      publishedAt: blogStatus === 'published' ? new Date() : null
    });

    const populated = await Blog.findById(blog._id).populate('author', 'name avatar bio');

    res.status(201).json({
      success: true,
      blog: populated
    });
  } catch (err) {
    next(err);
  }
};

const updateBlog = async (req, res, next) => {
  try {
    const { id } = req.params;
    const blog = await Blog.findById(id);

    if (!blog) {
      return next(new AppError('Blog post not found.', 404));
    }

    const isOwner = blog.author.equals(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return next(new AppError('You are not authorized to edit this blog.', 403));
    }

    const { title, description, content, coverImage, coverPublicId, category, tags, status } = req.body;

    if (typeof title === 'string' && title.trim()) {
      if (title.trim() !== blog.title) {
        blog.slug = await generateUniqueSlug(Blog, title.trim(), blog._id);
      }
      blog.title = title.trim();
    }

    if (typeof description === 'string' && description.trim()) {
      blog.description = description.trim();
    }

    if (typeof content === 'string') {
      const cleanContent = sanitizeBlogHtml(content);
      if (!cleanContent || !cleanContent.replace(/<[^>]+>/g, '').trim()) {
        return next(new AppError('Blog content cannot be empty.', 400));
      }
      blog.content = cleanContent;
      blog.readingTime = calculateReadingTime(cleanContent);
    }

    if (typeof coverImage === 'string') {
      if (
        blog.coverPublicId &&
        coverPublicId !== undefined &&
        coverPublicId !== blog.coverPublicId
      ) {
        await deleteFromCloudinary(blog.coverPublicId);
      }
      blog.coverImage = coverImage.trim();
      blog.coverPublicId = typeof coverPublicId === 'string' ? coverPublicId.trim() : '';
    }

    if (typeof category === 'string' && category.trim()) {
      blog.category = category.trim();
    }

    if (tags !== undefined) {
      blog.tags = normalizeTags(tags);
    }

    if (status === 'published' || status === 'draft') {
      if (status === 'published' && !blog.publishedAt) {
        blog.publishedAt = new Date();
      }
      blog.status = status;
    }

    await blog.save();
    const populated = await Blog.findById(blog._id).populate('author', 'name avatar bio');

    res.status(200).json({
      success: true,
      blog: populated
    });
  } catch (err) {
    next(err);
  }
};

const deleteBlog = async (req, res, next) => {
  try {
    const { id } = req.params;
    const blog = await Blog.findById(id);

    if (!blog) {
      return next(new AppError('Blog post not found.', 404));
    }

    const isOwner = blog.author.equals(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return next(new AppError('You are not authorized to delete this blog.', 403));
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
      message: 'Blog deleted successfully.'
    });
  } catch (err) {
    next(err);
  }
};

const toggleLike = async (req, res, next) => {
  try {
    const { id } = req.params;
    const blog = await Blog.findById(id);

    if (!blog || blog.status !== 'published') {
      return next(new AppError('Published blog post not found.', 404));
    }

    const existing = await Like.findOne({ blog: id, user: req.user._id });
    let liked = false;

    if (existing) {
      await existing.deleteOne();
      liked = false;
    } else {
      try {
        await Like.create({ blog: id, user: req.user._id });
        liked = true;
      } catch (err) {
        if (err.code === 11000) {
          liked = true;
        } else {
          throw err;
        }
      }
    }

    const likesCount = await Like.countDocuments({ blog: id });
    await Blog.findByIdAndUpdate(id, { likesCount });

    res.status(200).json({
      success: true,
      liked,
      likesCount
    });
  } catch (err) {
    next(err);
  }
};

const reportBlog = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason, details } = req.body;

    const blog = await Blog.findById(id);
    if (!blog || blog.status !== 'published') {
      return next(new AppError('Published blog post not found.', 404));
    }

    const existing = await Report.findOne({ blog: id, reporter: req.user._id });
    if (existing) {
      return next(new AppError('You have already reported this blog post.', 409));
    }

    const report = await Report.create({
      blog: id,
      reporter: req.user._id,
      reason,
      details: typeof details === 'string' ? details.trim() : ''
    });

    res.status(201).json({
      success: true,
      message: 'Thank you. Your report has been submitted for moderator review.',
      reportId: report._id
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getBlogs,
  getCategoriesAndTags,
  getSearchSuggestions,
  getMyBlogs,
  getBlogByIdOrSlug,
  createBlog,
  updateBlog,
  deleteBlog,
  toggleLike,
  reportBlog
};
