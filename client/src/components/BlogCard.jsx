import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Clock, BookOpen } from 'lucide-react';
import Avatar from './Avatar';
import { formatDate } from '../utils/formatters';

export default function BlogCard({ blog }) {
  const targetUrl = `/blog/${blog.slug || blog._id}`;
  const authorId = blog.author?._id;

  return (
    <article className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col shadow-sm hover:shadow-md hover:border-indigo-200 transition-all duration-200">
      <Link to={targetUrl} className="block relative h-48 overflow-hidden bg-slate-100">
        {blog.coverImage ? (
          <img
            src={blog.coverImage}
            alt={blog.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-50 via-slate-100 to-amber-50 flex items-center justify-center">
            <BookOpen className="w-10 h-10 text-indigo-300" />
          </div>
        )}
        <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-semibold bg-white/95 text-indigo-700 shadow-sm backdrop-blur-sm">
          {blog.category || 'General'}
        </span>
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-2.5">
          <span>{formatDate(blog.publishedAt || blog.createdAt)}</span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {blog.readingTime || 1} min read
          </span>
        </div>

        <Link to={targetUrl} className="block group-hover:text-indigo-600 transition-colors">
          <h3 className="font-serif text-xl font-bold text-slate-900 leading-snug line-clamp-2 mb-2">
            {blog.title}
          </h3>
        </Link>

        <p className="text-sm text-slate-600 line-clamp-2 mb-4 leading-relaxed flex-1">
          {blog.description}
        </p>

        {blog.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {blog.tags.slice(0, 3).map((tag) => (
              <Link
                key={tag}
                to={`/explore?tag=${encodeURIComponent(tag)}`}
                className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}

        <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
          {authorId ? (
            <Link
              to={`/author/${authorId}`}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-80 transition-opacity"
            >
              <Avatar src={blog.author?.avatar} name={blog.author?.name || 'Author'} size="sm" />
              <span className="text-sm font-semibold text-slate-800 truncate">
                {blog.author?.name || 'Anonymous'}
              </span>
            </Link>
          ) : (
            <span className="text-sm text-slate-500">Unknown author</span>
          )}

          <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
            <span className="inline-flex items-center gap-1" title="Likes">
              <Heart
                className={`w-4 h-4 ${blog.isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`}
              />
              {blog.likesCount ?? 0}
            </span>
            <span className="inline-flex items-center gap-1" title="Comments">
              <MessageCircle className="w-4 h-4 text-slate-400" />
              {blog.commentsCount ?? 0}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
