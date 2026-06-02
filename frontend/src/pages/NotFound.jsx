import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div className="glass max-w-md rounded-3xl p-8 shadow-glow">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-500">404</p>
        <h1 className="mt-3 text-3xl font-black text-slate-900">Page not found</h1>
        <p className="mt-3 text-sm text-slate-600">The route you opened does not exist in this starter.</p>
        <Link to="/dashboard" className="mt-6 inline-flex rounded-full bg-slate-900 px-5 py-3 font-semibold text-white">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}