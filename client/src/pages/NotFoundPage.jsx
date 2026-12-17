import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-indigo-600 mb-2">404</p>
      <h1 className="font-serif text-4xl font-bold text-slate-900 mb-3">Page not found</h1>
      <p className="text-slate-600 max-w-md mb-6">
        The page you&apos;re looking for doesn&apos;t exist or may have been moved.
      </p>
      <Link
        to="/"
        className="px-5 py-2.5 rounded-full bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors"
      >
        Return Home
      </Link>
    </div>
  );
}
