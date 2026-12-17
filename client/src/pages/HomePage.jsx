import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, Sparkles, PenSquare, Compass } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import BlogCard from '../components/BlogCard';
import { BlogCardSkeleton, EmptyState } from '../components/EmptyState';

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const [latestBlogs, setLatestBlogs] = useState([]);
  const [popularBlogs, setPopularBlogs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const fetchHome = async () => {
      setLoading(true);
      try {
        const [latestRes, popularRes, catRes] = await Promise.all([
          api.get('/blogs?sort=latest&limit=6'),
          api.get('/blogs?sort=popular&limit=3'),
          api.get('/blogs/categories')
        ]);
        if (!mounted) return;
        setLatestBlogs(latestRes.data.blogs || []);
        setPopularBlogs(popularRes.data.blogs || []);
        setCategories(catRes.data.categories || []);
      } catch {
        // Handled cleanly with empty states
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchHome();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/80">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-50 via-white to-amber-50/40 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              Where deep ideas find thoughtful readers
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight leading-[1.1] mb-6">
              Stories, engineering notes, and perspectives worth your time.
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 leading-relaxed mb-8 max-w-2xl">
              Discover independent writers, publish rich long-form articles, build your audience,
              and join meaningful conversations across technology, design, and craft.
            </p>
            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                to={isAuthenticated ? '/write' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm hover:shadow transition-all"
              >
                <PenSquare className="w-4 h-4" />
                {isAuthenticated ? 'Write an Article' : 'Start Writing Free'}
              </Link>
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-all"
              >
                <Compass className="w-4 h-4 text-slate-500" />
                Explore Library
              </Link>
            </div>
          </div>

          {/* Topic Chips */}
          {categories.length > 0 && (
            <div className="mt-12 pt-8 border-t border-slate-200/70 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-2">
                Browse Topics
              </span>
              {categories.slice(0, 8).map((cat) => (
                <Link
                  key={cat.name}
                  to={`/explore?category=${encodeURIComponent(cat.name)}`}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-indigo-600 hover:text-white transition-colors"
                >
                  {cat.name}
                  {cat.count > 0 ? ` (${cat.count})` : ''}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Popular Stories */}
      {(loading || popularBlogs.length > 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
                Popular on Inkwell
              </h2>
            </div>
            <Link
              to="/explore?sort=popular"
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              See all
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {loading
              ? [1, 2, 3].map((i) => <BlogCardSkeleton key={i} />)
              : popularBlogs.map((blog) => <BlogCard key={blog._id} blog={blog} />)}
          </div>
        </section>
      )}

      {/* Latest Stories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Latest Publications
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Fresh perspectives published by our community
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Browse all
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <BlogCardSkeleton key={i} />
            ))}
          </div>
        ) : latestBlogs.length === 0 ? (
          <EmptyState
            icon={PenSquare}
            title="No published articles yet"
            description="Be the first writer to share a story on Inkwell. Create an account and publish your first article in minutes."
            actionLabel={isAuthenticated ? 'Write First Article' : 'Create Account'}
            actionTo={isAuthenticated ? '/write' : '/register'}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestBlogs.map((blog) => (
              <BlogCard key={blog._id} blog={blog} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
