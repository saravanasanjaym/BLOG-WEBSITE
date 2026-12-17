import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, Flag, MessageCircle, Heart, ShieldAlert, Trash2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { formatDate } from '../utils/formatters';

export default function AdminDashboardPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('users');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, blogsRes, reportsRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users?limit=50'),
        api.get('/admin/blogs?limit=50'),
        api.get('/admin/reports')
      ]);
      setStats(statsRes.data.stats);
      setUsers(usersRes.data.users || []);
      setBlogs(blogsRes.data.blogs || []);
      setReports(reportsRes.data.reports || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load admin console.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleToggleSuspend = async (target) => {
    try {
      await api.patch(`/admin/users/${target._id}`, { isSuspended: !target.isSuspended });
      toast.success(target.isSuspended ? 'User reinstated.' : 'User suspended.');
      loadAdminData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeleteUser = async (targetId) => {
    if (!window.confirm('Delete this user and all of their content permanently?')) return;
    try {
      await api.delete(`/admin/users/${targetId}`);
      toast.success('User removed.');
      loadAdminData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleModerateBlog = async (blogId, nextStatus) => {
    try {
      await api.patch(`/admin/blogs/${blogId}/status`, { status: nextStatus });
      toast.success(`Blog set to ${nextStatus}.`);
      loadAdminData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDeleteBlog = async (blogId) => {
    if (!window.confirm('Permanently delete this blog post?')) return;
    try {
      await api.delete(`/admin/blogs/${blogId}`);
      toast.success('Blog removed.');
      loadAdminData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleResolveReport = async (reportId, status) => {
    try {
      await api.patch(`/admin/reports/${reportId}`, { status });
      toast.success(`Report marked as ${status}.`);
      loadAdminData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
          <ShieldAlert className="w-3.5 h-3.5" />
          Administrator Console
        </div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Platform Moderation & Analytics</h1>
      </div>

      {/* Platform KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        {[
          { label: 'Total Users', value: stats?.totalUsers ?? 0, icon: Users },
          { label: 'Published Blogs', value: stats?.publishedBlogs ?? 0, icon: FileText },
          { label: 'Draft Blogs', value: stats?.draftBlogs ?? 0, icon: FileText },
          { label: 'Total Likes', value: stats?.totalLikes ?? 0, icon: Heart },
          { label: 'Total Comments', value: stats?.totalComments ?? 0, icon: MessageCircle },
          { label: 'Pending Reports', value: stats?.pendingReports ?? 0, icon: Flag }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
              <Icon className="w-4 h-4 text-indigo-600 mb-2" />
              <p className="text-2xl font-bold text-slate-900">{loading ? '—' : card.value}</p>
              <p className="text-xs text-slate-500">{card.label}</p>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 mb-6">
        {[
          { id: 'users', label: `Users (${users.length})` },
          { id: 'blogs', label: `All Blogs (${blogs.length})` },
          { id: 'reports', label: `Reports (${reports.length})` }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === item.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Blogs</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar src={u.avatar} name={u.name} size="sm" />
                        <div>
                          <Link to={`/author/${u._id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                            {u.name}
                          </Link>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 capitalize">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{u.blogsCount ?? 0}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          u.isSuspended ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {u.isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleSuspend(u)}
                            className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {u.isSuspended ? 'Reinstate' : 'Suspend'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u._id)}
                            className="px-3 py-1 rounded-lg border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'blogs' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Title</th>
                <th className="px-5 py-3.5">Author</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Created</th>
                <th className="px-5 py-3.5 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {blogs.map((b) => (
                <tr key={b._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 max-w-xs truncate">
                    <Link to={`/blog/${b.slug || b._id}`} className="hover:text-indigo-600">
                      {b.title}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{b.author?.name || 'Unknown'}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        b.status === 'published'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">{formatDate(b.createdAt)}</td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleModerateBlog(b._id, b.status === 'published' ? 'draft' : 'published')
                      }
                      className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {b.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlog(b._id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
              No reported articles in the moderation queue.
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 capitalize">
                      {rep.reason}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 capitalize">
                      {rep.status}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900">
                    Article:{' '}
                    {rep.blog ? (
                      <Link
                        to={`/blog/${rep.blog.slug || rep.blog._id}`}
                        className="text-indigo-600 hover:underline"
                      >
                        {rep.blog.title}
                      </Link>
                    ) : (
                      'Deleted article'
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    Reported by {rep.reporter?.name || 'User'} • {rep.details || 'No extra details'}
                  </p>
                </div>

                {rep.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep._id, 'dismissed')}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep._id, 'removed')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                    >
                      Unpublish & Resolve
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
