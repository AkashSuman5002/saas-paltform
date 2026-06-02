import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function UserDashboard() {
  const auth = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    http
      .get('/dashboard/user')
      .then((res) => setData(res.data))
      .catch(() => setError('Could not load your profile and purchases.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const profile = data?.profile;

  return (
    <div className="space-y-8">
      <section className="rounded-4xl bg-slate-900 px-6 py-8 text-white shadow-glow sm:px-8">
        <p className="text-sm uppercase tracking-[0.3em] text-teal-300">My account</p>
        <h1 className="mt-3 text-4xl font-black">Hello, {auth?.user?.name || 'User'}</h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          Your profile and purchase history. Buy plans from the Plans page — only user accounts can checkout.
        </p>
      </section>

      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <section className="grid gap-4 md:grid-cols-2">
        <article className="glass rounded-3xl p-6 shadow-glow">
          <h2 className="text-lg font-bold">My profile</h2>
          {loading ? (
            <p className="mt-4 text-slate-600">Loading…</p>
          ) : (
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">{profile?.name}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-900">{profile?.email}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-medium text-slate-900">{profile?.role}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Current plan</dt>
                <dd className="font-medium text-teal-700">{data?.currentPlan || 'None'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Member since</dt>
                <dd className="font-medium text-slate-900">{formatDate(profile?.created_at)}</dd>
              </div>
            </dl>
          )}
          <Link
            to="/profile"
            className="mt-4 inline-block text-sm font-semibold text-teal-600 hover:underline"
          >
            Full profile →
          </Link>
        </article>

        <article className="glass rounded-3xl p-6 shadow-glow">
          <h2 className="text-lg font-bold">Buy a plan</h2>
          <p className="mt-2 text-sm text-slate-600">Choose Starter, Pro, or another plan and pay with card or UPI.</p>
          <Link
            to="/plans"
            className="mt-4 inline-flex rounded-2xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-500"
          >
            View plans
          </Link>
        </article>
      </section>

      <article className="glass overflow-hidden rounded-3xl shadow-glow">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold">My purchases</h2>
          <p className="text-sm text-slate-600">Only your orders — saved in the database and kept after refresh.</p>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-white/80 text-slate-500">
            <tr>
              <th className="px-6 py-3">Plan</th>
              <th className="px-6 py-3">Amount</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3">Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-6 py-4" colSpan={4}>Loading…</td></tr>
            ) : (data?.purchases || []).length === 0 ? (
              <tr>
                <td className="px-6 py-4" colSpan={4}>
                  No purchases yet. <Link to="/plans" className="font-semibold text-teal-600">Buy a plan</Link>
                </td>
              </tr>
            ) : (
              data.purchases.map((p) => (
                <tr key={p._id || p.id} className="border-t border-slate-100">
                  <td className="px-6 py-3">{p.subscription_id?.plan_id?.name || '—'}</td>
                  <td className="px-6 py-3">₹{p.amount}</td>
                  <td className="px-6 py-3">{p.status}</td>
                  <td className="px-6 py-3">{formatDate(p.createdAt || p.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </article>
    </div>
  );
}
