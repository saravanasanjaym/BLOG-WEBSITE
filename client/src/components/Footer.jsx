import { Link } from 'react-router-dom';
import { Feather } from 'lucide-react';
import { BLOG_CATEGORIES } from '../utils/formatters';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center">
                <Feather className="w-4 h-4" />
              </div>
              <span className="font-serif text-xl font-bold text-slate-900">Inkwell</span>
            </Link>
            <p className="text-sm text-slate-500 max-w-md leading-relaxed">
              An open, modern publishing platform where writers, engineers, designers, and curious
              thinkers share deep-dive articles with readers everywhere.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/explore" className="hover:text-indigo-600 transition-colors">
                  Explore Articles
                </Link>
              </li>
              <li>
                <Link to="/explore?sort=popular" className="hover:text-indigo-600 transition-colors">
                  Popular Stories
                </Link>
              </li>
              <li>
                <Link to="/write" className="hover:text-indigo-600 transition-colors">
                  Start Writing
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-indigo-600 transition-colors">
                  Author Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
              Topics
            </h4>
            <ul className="grid grid-cols-2 gap-2 text-sm text-slate-600">
              {BLOG_CATEGORIES.slice(0, 6).map((cat) => (
                <li key={cat}>
                  <Link
                    to={`/explore?category=${encodeURIComponent(cat)}`}
                    className="hover:text-indigo-600 transition-colors"
                  >
                    {cat}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Inkwell Publishing Platform. Built with the MERN stack.</p>
          <p>Crafted for readers and writers.</p>
        </div>
      </div>
    </footer>
  );
}
