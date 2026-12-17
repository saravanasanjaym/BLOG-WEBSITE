import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Calendar, UserPlus, UserCheck, BookOpen, X } from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import BlogCard from '../components/BlogCard';
import { EmptyState } from '../components/EmptyState';
import { formatDate } from '../utils/formatters';

export default function AuthorProfilePage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [author, setAuthor] = useState(null);
  const [blogs, setBlogs] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalTitle, setModalTitle] = useState('');
  const [modalUsers, setModalUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadProfile = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/users/${id}`);
        if (!mounted) return;
        setAuthor(data.author);
        setBlogs(data.blogs || []);
        setIsFollowing(Boolean(data.isFollowing));
      } catch (err) {
        if (mounted) toast.error(getApiErrorMessage(err, 'Author not found.'));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      mounted = false;
    };
  }, [id, toast]);

  const handleToggleFollow = async () => {
    if (!isAuthenticated) {
      toast.info('Sign in to follow authors.');
      navigate('/login');
      return;
    }
    try {
      const { data } = await api.post(`/users/${id}/follow`);
      setIsFollowing(data.following);
      setAuthor((prev) => ({ ...prev, followersCount: data.followersCount }));
      toast.success(data.following ? `Following ${author.name}` : `Unfollowed ${author.name}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const openConnectionsModal = async (type) => {
    try {
      const { data } = await api.get(`/users/${id}/${type}`);
      setModalTitle(type === 'followers' ? 'Followers' : 'Following');
      setModalUsers(data.users || []);
      setModalOpen(true);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-14 animate-pulse space-y-6">
        <div className="h-44 bg-slate-200 rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-64 bg-slate-200 rounded-2xl" />
          <div className="h-64 bg-slate-200 rounded-2xl" />
          <div className="h-64 bg-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!author) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-slate-900 mb-3">Author Not Found</h1>
        <Link to="/explore" className="text-indigo-600 font-semibold hover:underline">
          Explore published articles
        </Link>
      </div>
    );
  }

  const isOwnProfile = user?._id === author._id;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 shadow-sm mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <Avatar src={author.avatar} name={author.name} size="xl" />
            <div>
              <h1 className="font-serif text-3xl font-bold text-slate-900">{author.name}</h1>
              <p className="text-sm text-slate-600 mt-1.5 max-w-xl leading-relaxed">
                {author.bio || 'Independent writer sharing ideas on Inkwell.'}
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Joined {formatDate(author.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={() => openConnectionsModal('followers')}
                  className="hover:text-indigo-600 transition-colors"
                >
                  <span className="text-slate-900">{author.followersCount ?? 0}</span> Followers
                </button>
                <button
                  type="button"
                  onClick={() => openConnectionsModal('following')}
                  className="hover:text-indigo-600 transition-colors"
                >
                  <span className="text-slate-900">{author.followingCount ?? 0}</span> Following
                </button>
                <span>
                  <span className="text-slate-900">{blogs.length}</span> Published Posts
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {isOwnProfile ? (
              <Link
                to="/dashboard"
                className="inline-flex px-5 py-2.5 rounded-full border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Edit Profile in Dashboard
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-colors ${
                  isFollowing
                    ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="w-4 h-4" />
                    Following
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Follow Author
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <h2 className="font-serif text-2xl font-bold text-slate-900 mb-6">
        Articles by {author.name}
      </h2>

      {blogs.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No published articles yet"
          description={`${author.name} hasn't published any stories yet.`}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blogs.map((blog) => (
            <BlogCard key={blog._id} blog={blog} />
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">{modalTitle}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-3">
              {modalUsers.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No users to display.</p>
              ) : (
                modalUsers.map((u) => (
                  <Link
                    key={u._id}
                    to={`/author/${u._id}`}
                    onClick={() => setModalOpen(false)}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    <Avatar src={u.avatar} name={u.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{u.name}</p>
                      <p className="text-xs text-slate-500 truncate">{u.bio || 'Inkwell writer'}</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
