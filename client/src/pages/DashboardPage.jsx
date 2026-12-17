import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  FileEdit,
  Heart,
  MessageCircle,
  Users,
  UserCheck,
  PenSquare,
  Trash2,
  Edit3,
  Eye,
  Globe,
  Archive
} from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import ImageUploader from '../components/ImageUploader';
import { EmptyState } from '../components/EmptyState';
import { formatDate, formatRelativeTime } from '../utils/formatters';

export default function DashboardPage() {
  const { user, updateAuthUser } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('overview');
  const [blogFilter, setBlogFilter] = useState('all');
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState({ comments: [], followers: [] });
  const [myBlogs, setMyBlogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [avatarPublicId, setAvatarPublicId] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [dashRes, blogsRes] = await Promise.all([
        api.get('/users/dashboard'),
        api.get('/blogs/my?limit=50')
      ]);
      setStats(dashRes.data.stats);
      setActivity(dashRes.data.recentActivity || { comments: [], followers: [] });
      setMyBlogs(blogsRes.data.blogs || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setBio(user.bio || '');
      setAvatar(user.avatar || '');
    }
  }, [user]);

  const handleToggleStatus = async (blog) => {
    const nextStatus = blog.status === 'published' ? 'draft' : 'published';
    try {
      await api.put(`/blogs/${blog._id}`, { status: nextStatus });
      toast.success(nextStatus === 'published' ? 'Article published!' : 'Moved to drafts.');
      loadDashboard();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeleteBlog = async (blogId) => {
    if (!window.confirm('Delete this article permanently?')) return;
    try {
      await api.delete(`/blogs/${blogId}`);
      toast.success('Article deleted.');
      loadDashboard();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put('/users/profile', {
        name: name.trim(),
        bio: bio.trim(),
        avatar,
        avatarPublicId
      });
      updateAuthUser(data.user);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword,
        newPassword,
        confirmPassword
      });
      if (data.token) localStorage.setItem('inkwell_token', data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const filteredBlogs = myBlogs.filter((b) =>
    blogFilter === 'all' ? true : b.status === blogFilter
  );

  const statCards = [
    { label: 'Published', value: stats?.totalPublished ?? 0, icon: FileText, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Drafts', value: stats?.totalDrafts ?? 0, icon: FileEdit, color: 'text-amber-600 bg-amber-50' },
    { label: 'Likes Received', value: stats?.totalLikesReceived ?? 0, icon: Heart, color: 'text-rose-600 bg-rose-50' },
    { label: 'Comments', value: stats?.totalCommentsReceived ?? 0, icon: MessageCircle, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Followers', value: stats?.followersCount ?? 0, icon: Users, color: 'text-violet-600 bg-violet-50' },
    { label: 'Following', value: stats?.followingCount ?? 0, icon: UserCheck, color: 'text-sky-600 bg-sky-50' }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <Avatar src={user?.avatar} name={user?.name} size="lg" />
          <div>
            <h1 className="font-serif text-3xl font-bold text-slate-900">Creator Dashboard</h1>
            <p className="text-sm text-slate-500">
              Signed in as <span className="font-semibold text-slate-700">{user?.name}</span> •{' '}
              <Link to={`/author/${user?._id}`} className="text-indigo-600 hover:underline">
                View public profile
              </Link>
            </p>
          </div>
        </div>
        <Link
          to="/write"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition-colors"
        >
          <PenSquare className="w-4 h-4" />
          New Article
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 mb-8">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'blogs', label: `My Blogs (${myBlogs.length})` },
          { id: 'profile', label: 'Edit Profile' },
          { id: 'settings', label: 'Account Settings' }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === item.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm"
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-2xl font-bold text-slate-900">{loading ? '—' : card.value}</p>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{card.label}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4">Recent Comments on Your Work</h2>
              {activity.comments.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No recent comments yet.</p>
              ) : (
                <div className="space-y-4">
                  {activity.comments.map((c) => (
                    <div key={c._id} className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0">
                      <Avatar src={c.author?.avatar} name={c.author?.name || 'User'} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">{c.author?.name}</span> commented on{' '}
                          <Link
                            to={`/blog/${c.blog?.slug || c.blog?._id}`}
                            className="font-semibold text-indigo-600 hover:underline"
                          >
                            {c.blog?.title}
                          </Link>
                        </p>
                        <p className="text-sm text-slate-700 mt-1 line-clamp-2">{c.content}</p>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4">Recent Followers</h2>
              {activity.followers.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No followers yet. Keep publishing great articles!</p>
              ) : (
                <div className="space-y-3">
                  {activity.followers.map((f) => (
                    <Link
                      key={f._id}
                      to={`/author/${f.follower._id}`}
                      className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar src={f.follower.avatar} name={f.follower.name} size="sm" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{f.follower.name}</p>
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {f.follower.bio || 'Inkwell reader & writer'}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-slate-400">{formatRelativeTime(f.createdAt)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'blogs' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'published', 'draft'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setBlogFilter(status)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors ${
                  blogFilter === status
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredBlogs.length === 0 ? (
            <EmptyState
              icon={PenSquare}
              title="No articles in this view"
              description="Write a new article or switch filters to see your drafts and published posts."
              actionLabel="Write Article"
              actionTo="/write"
            />
          ) : (
            <div className="space-y-3">
              {filteredBlogs.map((blog) => (
                <div
                  key={blog._id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          blog.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {blog.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                      <span className="text-xs text-slate-500">{blog.category}</span>
                      <span className="text-xs text-slate-400">
                        • Updated {formatDate(blog.updatedAt)}
                      </span>
                    </div>
                    <Link
                      to={`/blog/${blog.slug || blog._id}`}
                      className="block font-serif text-lg font-bold text-slate-900 hover:text-indigo-600 truncate"
                    >
                      {blog.title}
                    </Link>
                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> {blog.views ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" /> {blog.likesCount ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5" /> {blog.commentsCount ?? 0}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(blog)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {blog.status === 'published' ? (
                        <>
                          <Archive className="w-3.5 h-3.5" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          Publish
                        </>
                      )}
                    </button>
                    <Link
                      to={`/edit/${blog._id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlog(blog._id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-2xl bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-5"
        >
          <h2 className="text-lg font-bold text-slate-900">Edit Public Profile</h2>
          <ImageUploader
            label="Profile Photo"
            folder="avatars"
            compact
            value={avatar}
            onChange={(url, pubId) => {
              setAvatar(url);
              setAvatarPublicId(pubId);
            }}
          />
          <div>
            <label htmlFor="profile-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 outline-none text-sm"
            />
          </div>
          <div>
            <label htmlFor="profile-bio" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Short Biography
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell readers what you write about..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 outline-none text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={handleChangePassword}
          className="max-w-xl bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">Account Security</h2>
            <p className="text-xs text-slate-500 mt-1">
              Email: {user?.email} • Role: <span className="capitalize font-semibold">{user?.role}</span>
            </p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 outline-none text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingPassword}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      )}
    </div>
  );
}
