import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-semibold text-accent">404</p>
      <h1 className="mt-4 text-xl font-semibold text-white">Page not found</h1>
      <p className="mt-1 text-sm text-slate-400">The page you are looking for does not exist.</p>
      <Link to="/" className="mt-6 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:opacity-90">
        Back to home
      </Link>
    </div>
  );
}
