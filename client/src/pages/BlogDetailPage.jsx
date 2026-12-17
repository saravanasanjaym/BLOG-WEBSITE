import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Share2,
  Clock,
  Eye,
  Edit3,
  Trash2,
  Flag,
  UserPlus,
  UserCheck,
  Send,
  X
} from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import BlogCard from '../components/BlogCard';
import { formatDate, formatRelativeTime, sanitizeHtmlForRender } from '../utils/formatters';

export default function BlogDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [blog, setBlog] = useState(null);
  const [relatedBlogs, setRelatedBlogs] = useState([]);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadBlog = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/blogs/${encodeURIComponent(idOrSlug)}`);
        if (!mounted) return;
        setBlog(data.blog);
        setRelatedBlogs(data.relatedBlogs || []);

        const commentsRes = await api.get(`/blogs/${data.blog._id}/comments`);
        if (mounted) {
          setComments(commentsRes.data.comments || []);
        }
      } catch (err) {
        if (mounted) {
          setError(getApiErrorMessage(err, 'Article not found.'));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadBlog();
    return () => {
      mounted = false;
    };
  }, [idOrSlug]);

  const handleLike = async () => {
    if (!isAuthenticated) {
      toast.info('Please sign in to like articles.');
      navigate('/login');
      return;
    }
    try {
      const { data } = await api.post(`/blogs/${blog._id}/like`);
      setBlog((prev) => ({
        ...prev,
        isLiked: data.liked,
        likesCount: data.likesCount
      }));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleFollow = async () => {
    if (!isAuthenticated) {
      toast.info('Please sign in to follow authors.');
      navigate('/login');
      return;
    }
    try {
      const { data } = await api.post(`/users/${blog.author._id}/follow`);
      setBlog((prev) => ({
        ...prev,
        isFollowingAuthor: data.following,
        author: { ...prev.author, followersCount: data.followersCount }
      }));
      toast.success(data.following ? `Following ${blog.author.name}` : `Unfollowed ${blog.author.name}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: blog.title, text: blog.description, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Article link copied to clipboard!');
    } catch {
      toast.info(shareUrl);
    }
  };

  const handleDeleteBlog = async () => {
    if (!window.confirm('Are you sure you want to delete this article permanently?')) return;
    try {
      await api.delete(`/blogs/${blog._id}`);
      toast.success('Article deleted.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const { data } = await api.post(`/blogs/${blog._id}/comments`, {
        content: commentText.trim()
      });
      setComments((prev) => [data.comment, ...prev]);
      setBlog((prev) => ({ ...prev, commentsCount: data.commentsCount }));
      setCommentText('');
      toast.success('Comment posted.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSaveCommentEdit = async (commentId) => {
    if (!editingCommentText.trim()) return;
    try {
      const { data } = await api.put(`/comments/${commentId}`, {
        content: editingCommentText.trim()
      });
      setComments((prev) => prev.map((c) => (c._id === commentId ? data.comment : c)));
      setEditingCommentId(null);
      toast.success('Comment updated.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const { data } = await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      setBlog((prev) => ({ ...prev, commentsCount: data.commentsCount }));
      toast.success('Comment removed.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const { data } = await api.post(`/blogs/${blog._id}/report`, {
        reason: reportReason,
        details: reportDetails
      });
      toast.success(data.message);
      setReportOpen(false);
      setReportDetails('');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 animate-pulse space-y-6">
        <div className="h-6 w-28 bg-slate-200 rounded-full" />
        <div className="h-12 w-full bg-slate-200 rounded-xl" />
        <div className="h-72 w-full bg-slate-200 rounded-2xl" />
        <div className="space-y-3">
          <div className="h-4 bg-slate-200 rounded w-full" />
          <div className="h-4 bg-slate-200 rounded w-5/6" />
          <div className="h-4 bg-slate-200 rounded w-4/6" />
        </div>
      </div>
    );
  }

  if (error || !blog) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-slate-900 mb-3">Article Unavailable</h1>
        <p className="text-slate-600 mb-6">{error || 'This article could not be found.'}</p>
        <Link
          to="/explore"
          className="inline-flex px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const isOwner = user && blog.author && user._id === blog.author._id;
  const canManage = isOwner || user?.role === 'admin';

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      {/* Category & Status */}
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <Link
          to={`/explore?category=${encodeURIComponent(blog.category)}`}
          className="px-3.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors"
        >
          {blog.category}
        </Link>
        {blog.status === 'draft' && (
          <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
            Draft Preview
          </span>
        )}
        <span className="text-xs text-slate-500 flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          {blog.readingTime || 1} min read
        </span>
        <span className="text-xs text-slate-500 flex items-center gap-1">
          <Eye className="w-3.5 h-3.5" />
          {blog.views ?? 0} views
        </span>
      </div>

      {/* Title & Subtitle */}
      <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 leading-tight mb-4">
        {blog.title}
      </h1>
      <p className="text-lg sm:text-xl text-slate-600 leading-relaxed mb-7">{blog.description}</p>

      {/* Author Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 px-5 bg-white rounded-2xl border border-slate-200/80 mb-8 shadow-sm">
        <div className="flex items-center gap-3">
          {blog.author && (
            <Link to={`/author/${blog.author._id}`} className="flex items-center gap-3 group">
              <Avatar src={blog.author.avatar} name={blog.author.name} size="md" />
              <div>
                <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {blog.author.name}
                </p>
                <p className="text-xs text-slate-500">
                  Published {formatDate(blog.publishedAt || blog.createdAt)} •{' '}
                  {blog.author.followersCount ?? 0} followers
                </p>
              </div>
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {blog.author && !isOwner && (
            <button
              type="button"
              onClick={handleFollow}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                blog.isFollowingAuthor
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {blog.isFollowingAuthor ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  Following
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  Follow
                </>
              )}
            </button>
          )}

          {canManage && (
            <>
              <Link
                to={`/edit/${blog._id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </Link>
              <button
                type="button"
                onClick={handleDeleteBlog}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {/* Cover Image */}
      {blog.coverImage && (
        <div className="mb-9 rounded-3xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
          <img
            src={blog.coverImage}
            alt={blog.title}
            className="w-full max-h-[480px] object-cover"
          />
        </div>
      )}

      {/* Article Body */}
      <div
        className="prose-inkwell bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 shadow-sm"
        dangerouslySetInnerHTML={{ __html: sanitizeHtmlForRender(blog.content) }}
      />

      {/* Tags */}
      {blog.tags?.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-6">
          {blog.tags.map((tag) => (
            <Link
              key={tag}
              to={`/explore?tag=${encodeURIComponent(tag)}`}
              className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition-colors"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}

      {/* Action Bar */}
      {blog.status === 'published' && (
        <div className="mt-8 py-4 px-5 bg-white rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLike}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
                blog.isLiked
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Heart className={`w-4 h-4 ${blog.isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span>{blog.likesCount ?? 0}</span>
              <span>{blog.likesCount === 1 ? 'Like' : 'Likes'}</span>
            </button>

            <a
              href="#comments"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{blog.commentsCount ?? comments.length} Comments</span>
            </a>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>

            {isAuthenticated && !isOwner && (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Report article"
              >
                <Flag className="w-3.5 h-3.5" />
                Report
              </button>
            )}
          </div>
        </div>
      )}

      {/* Comments Section */}
      {blog.status === 'published' && (
        <section id="comments" className="mt-12">
          <h2 className="font-serif text-2xl font-bold text-slate-900 mb-5">
            Discussion ({blog.commentsCount ?? comments.length})
          </h2>

          {isAuthenticated ? (
            <form
              onSubmit={handleAddComment}
              className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm"
            >
              <textarea
                rows={3}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share your thoughts on this article..."
                className="w-full resize-none outline-none text-sm text-slate-800 placeholder:text-slate-400"
              />
              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={submittingComment || !commentText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submittingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-slate-100/80 rounded-2xl p-5 mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">Sign in to join the conversation and leave a comment.</p>
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
              >
                Sign In to Comment
              </Link>
            </div>
          )}

          {comments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center bg-white rounded-2xl border border-slate-200/80">
              No comments yet. Start the conversation!
            </p>
          ) : (
            <div className="space-y-4">
              {comments.map((comment) => {
                const isCommentOwner = user && comment.author && user._id === comment.author._id;
                const canDeleteComment = isCommentOwner || user?.role === 'admin';
                const isEditing = editingCommentId === comment._id;

                return (
                  <div
                    key={comment._id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <Link
                        to={`/author/${comment.author?._id}`}
                        className="flex items-center gap-2.5 group"
                      >
                        <Avatar
                          src={comment.author?.avatar}
                          name={comment.author?.name || 'Reader'}
                          size="sm"
                        />
                        <div>
                          <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-600">
                            {comment.author?.name || 'Anonymous'}
                          </p>
                          <p className="text-xs text-slate-400">
                            {formatRelativeTime(comment.createdAt)}
                            {comment.isEdited && ' • edited'}
                          </p>
                        </div>
                      </Link>

                      <div className="flex items-center gap-2">
                        {isCommentOwner && !isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(comment._id);
                              setEditingCommentText(comment.content);
                            }}
                            className="text-xs font-semibold text-slate-500 hover:text-indigo-600"
                          >
                            Edit
                          </button>
                        )}
                        {canDeleteComment && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(comment._id)}
                            className="text-xs font-semibold text-slate-500 hover:text-rose-600"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-2 space-y-2">
                        <textarea
                          rows={2}
                          value={editingCommentText}
                          onChange={(e) => setEditingCommentText(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-400"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingCommentId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveCommentEdit(comment._id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {comment.content}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Related Stories */}
      {relatedBlogs.length > 0 && (
        <section className="mt-16 pt-10 border-t border-slate-200">
          <h2 className="font-serif text-2xl font-bold text-slate-900 mb-6">More in {blog.category}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedBlogs.map((rel) => (
              <BlogCard key={rel._id} blog={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Report Article</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report modal"
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Reason</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none"
                >
                  <option value="spam">Spam or promotional</option>
                  <option value="harassment">Harassment or hate speech</option>
                  <option value="misinformation">Misinformation</option>
                  <option value="copyright">Copyright violation</option>
                  <option value="inappropriate">Inappropriate content</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Additional details (optional)
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe the issue for moderators..."
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-50"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
