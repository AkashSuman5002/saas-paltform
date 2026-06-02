import { useEffect, useState } from 'react';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function Purchases() {
  const { user } = useAuth();
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    http
      .get('/purchases')
      .then((res) => setPurchases(res.data.purchases || []))
      .catch(() => setPurchases([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Platform</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">
          {user?.role === 'super_admin' ? 'All purchases' : 'Company purchases'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {user?.role === 'super_admin'
            ? 'Every purchase on the platform.'
            : 'Only purchases from users in your organization. Super admin is hidden.'}
        </p>
      </div>

      <div className="glass overflow-hidden rounded-3xl shadow-glow">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-white/80 text-slate-500">
            <tr>
              <th className="px-6 py-4">#</th>
              <th className="px-6 py-4">User</th>
              <th className="px-6 py-4">Email</th>
              <th className="px-6 py-4">Plan</th>
              <th className="px-6 py-4">Amount</th>
              <th className="px-6 py-4">Payment</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-6 py-4" colSpan={8}>Loading…</td></tr>
            ) : purchases.length === 0 ? (
              <tr><td className="px-6 py-4" colSpan={8}>No purchases yet — users can buy from the Plans page</td></tr>
            ) : (
              purchases.map((p, idx) => (
                <tr key={p._id || p.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-6 py-4">{idx + 1}</td>
                  <td className="px-6 py-4 font-medium">{p.user_id?.name || '—'}</td>
                  <td className="px-6 py-4">{p.user_id?.email || '—'}</td>
                  <td className="px-6 py-4">{p.subscription_id?.plan_id?.name || '—'}</td>
                  <td className="px-6 py-4">₹{p.amount}</td>
                  <td className="px-6 py-4">{p.payment_method || '—'}</td>
                  <td className="px-6 py-4">{p.status}</td>
                  <td className="px-6 py-4">{formatDate(p.createdAt || p.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
