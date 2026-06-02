import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';
import AddUserForm from '../components/AddUserForm';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function AdminDashboard() {
  const auth = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    http
      .get('/dashboard/admin')
      .then((res) => setData(res.data))
      .catch(() => setError('Could not load platform data. Is the backend running?'))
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

  return (
    <div className="space-y-8">
      <section className="rounded-4xl bg-slate-900 px-6 py-8 text-white shadow-glow sm:px-8">
        <p className="text-sm uppercase tracking-[0.3em] text-orange-300">Admin platform</p>
        <h1 className="mt-3 text-4xl font-black">Hello, {auth?.user?.name}</h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          Your company only — users and purchases in your organization. Super admin accounts are hidden from this view.
        </p>
      </section>

      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Active users', value: stats?.activeUsers ?? 0 },
          { label: 'Monthly revenue', value: stats?.monthlyRevenue === 0 ? '₹0' : `₹${(stats?.monthlyRevenue ?? 0).toLocaleString('en-IN')}` },
          { label: 'Paid orders', value: stats?.paidOrders ?? 0 }
        ].map((card) => (
          <article key={card.label} className="glass rounded-3xl p-5 shadow-glow">
            <p className="text-sm font-medium text-slate-500">{card.label}</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900">{loading ? '…' : card.value}</h2>
          </article>
        ))}
      </section>

      <section className="glass rounded-3xl p-5 shadow-glow">
        <h2 className="text-lg font-bold text-slate-900">Staff management</h2>
        <p className="mt-1 text-sm text-slate-600">
          Create and manage staff accounts with granular permissions and active/inactive status.
        </p>
        <Link to="/staff" className="mt-3 inline-flex rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Open staff management
        </Link>
      </section>

      <AddUserForm onSuccess={load} />

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="glass overflow-hidden rounded-3xl shadow-glow">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-bold">Recent users</h2>
            <Link to="/users" className="text-sm font-semibold text-teal-600 hover:underline">
              All users →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/80 text-slate-500">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Joined</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td className="px-6 py-4" colSpan={4}>Loading…</td></tr>
                ) : (data?.recentUsers || []).length === 0 ? (
                  <tr><td className="px-6 py-4" colSpan={4}>No users yet</td></tr>
                ) : (
                  data.recentUsers.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="px-6 py-3 font-medium">{u.name}</td>
                      <td className="px-6 py-3">{u.email}</td>
                      <td className="px-6 py-3">{u.role}</td>
                      <td className="px-6 py-3">{formatDate(u.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="glass overflow-hidden rounded-3xl shadow-glow">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-bold">Who bought what</h2>
            <Link to="/purchases" className="text-sm font-semibold text-teal-600 hover:underline">
              All purchases →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/80 text-slate-500">
                <tr>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Plan</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td className="px-6 py-4" colSpan={4}>Loading…</td></tr>
                ) : (data?.recentPurchases || []).length === 0 ? (
                  <tr><td className="px-6 py-4" colSpan={4}>No purchases yet</td></tr>
                ) : (
                  data.recentPurchases.map((p) => (
                    <tr key={p._id || p.id} className="border-t border-slate-100">
                      <td className="px-6 py-3">{p.user_id?.name || p.user_id?.email || '—'}</td>
                      <td className="px-6 py-3">{p.subscription_id?.plan_id?.name || '—'}</td>
                      <td className="px-6 py-3">₹{p.amount}</td>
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
        Refresh data
      </button>
    </div>
  );
}
