import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function SuperAdmin() {
  const auth = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    http
      .get('/dashboard/super-admin')
      .then((res) => setData(res.data))
      .catch(() => setError('Could not load platform data.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onFocus = () => load();
    const interval = setInterval(load, 15000);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  const stats = data?.stats;

  const statCards = [
    { label: 'Total users', value: stats?.totalUsers ?? 0 },
    { label: 'Organizations', value: stats?.totalOrganizations ?? 0 },
    { label: 'Monthly revenue', value: stats?.monthlyRevenue === 0 ? '₹0' : `₹${(stats?.monthlyRevenue ?? 0).toLocaleString('en-IN')}` },
    { label: 'Paid orders', value: stats?.paidOrders ?? 0 },
    { label: 'Active plans', value: stats?.activePlans ?? 0 },
    { label: 'Active subscriptions', value: stats?.activeSubscriptions ?? 0 }
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-4xl bg-gradient-to-br from-slate-900 via-slate-800 to-orange-900 px-6 py-8 text-white shadow-glow sm:px-8">
        <p className="text-sm uppercase tracking-[0.3em] text-orange-300">Super Admin</p>
        <h1 className="mt-3 text-4xl font-black">Entire platform data</h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          Hello, {auth?.user?.name}. You see every user, organization, and purchase across the whole SaaS — live from the database.
        </p>
      </section>

      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => (
          <article key={card.label} className="glass rounded-3xl p-5 shadow-glow">
            <p className="text-sm text-slate-500">{card.label}</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900">{loading ? '…' : card.value}</h2>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="glass overflow-hidden rounded-3xl shadow-glow lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-bold">All users</h2>
            <Link to="/users" className="text-sm font-semibold text-teal-600 hover:underline">Open users →</Link>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white/95 text-slate-500">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Organization</th>
                  <th className="px-6 py-3">Joined</th>
                </tr>
              </thead>
              <tbody>
                {(data?.users || []).length === 0 ? (
                  <tr><td className="px-6 py-4" colSpan={5}>No users yet</td></tr>
                ) : (
                  data.users.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="px-6 py-3 font-medium">{u.name}</td>
                      <td className="px-6 py-3">{u.email}</td>
                      <td className="px-6 py-3">{u.role}</td>
                      <td className="px-6 py-3 font-mono text-xs">{u.organization_id || '—'}</td>
                      <td className="px-6 py-3">{formatDate(u.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="glass overflow-hidden rounded-3xl shadow-glow">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-bold">Organizations</h2>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white/95 text-slate-500">
                <tr>
                  <th className="px-6 py-3">Company</th>
                  <th className="px-6 py-3">Owner</th>
                  <th className="px-6 py-3">Members</th>
                </tr>
              </thead>
              <tbody>
                {(data?.organizations || []).length === 0 ? (
                  <tr><td className="px-6 py-4" colSpan={3}>No organizations</td></tr>
                ) : (
                  data.organizations.map((org) => (
                    <tr key={org.id} className="border-t border-slate-100">
                      <td className="px-6 py-3 font-medium">{org.company_name}</td>
                      <td className="px-6 py-3">{org.owner?.email || '—'}</td>
                      <td className="px-6 py-3">{org.memberCount ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="glass overflow-hidden rounded-3xl shadow-glow">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-bold">All purchases</h2>
            <Link to="/purchases" className="text-sm font-semibold text-teal-600 hover:underline">Details →</Link>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white/95 text-slate-500">
                <tr>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Plan</th>
                  <th className="px-6 py-3">₹</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentPurchases || []).length === 0 ? (
                  <tr><td className="px-6 py-4" colSpan={4}>No purchases</td></tr>
                ) : (
                  data.recentPurchases.map((p) => (
                    <tr key={p._id || p.id} className="border-t border-slate-100">
                      <td className="px-6 py-3">{p.user_id?.name || p.user_id?.email || '—'}</td>
                      <td className="px-6 py-3">{p.subscription_id?.plan_id?.name || '—'}</td>
                      <td className="px-6 py-3">{p.amount}</td>
                      <td className="px-6 py-3">{p.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <button
        type="button"
        onClick={load}
        className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Refresh entire platform data
      </button>
    </div>
  );
}
