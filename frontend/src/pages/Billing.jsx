import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import http from '../api/http';

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

function invoiceId(purchase) {
  const id = purchase._id || purchase.id || '';
  const short = typeof id === 'string' ? id.slice(0, 8).toUpperCase() : 'ORDER';
  return `INV-${short}`;
}

function formatStatus(status) {
  if (!status) return '—';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function Billing() {
  const location = useLocation();
  const success = location.state?.paymentSuccess;
  const planName = location.state?.planName;
  const amount = location.state?.amount;

  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPurchases = useCallback(() => {
    setLoading(true);
    setError('');
    http
      .get('/purchases')
      .then((res) => setPurchases(res.data.purchases || []))
      .catch(() => setError('Could not load your billing history.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  useEffect(() => {
    if (success) {
      loadPurchases();
    }
  }, [success, loadPurchases]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Billing</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">Invoices and payment history</h1>
        <p className="mt-2 text-sm text-slate-600">Your real purchases from the database — not demo placeholders.</p>
      </div>

      {success ? (
        <div className="rounded-2xl bg-teal-600 px-4 py-4 text-white shadow-glow">
          <p className="font-semibold">Payment successful</p>
          <p className="mt-1 text-sm text-teal-50">
            {planName} is now active
            {amount > 0 ? ` — ₹${amount} paid` : ' (free plan)'}.
          </p>
        </div>
      ) : null}

      {error ? <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <div className="glass overflow-hidden rounded-3xl shadow-glow">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-white/80 text-slate-500">
            <tr>
              <th className="px-6 py-4">Invoice</th>
              <th className="px-6 py-4">Plan</th>
              <th className="px-6 py-4">Amount</th>
              <th className="px-6 py-4">Payment</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-6 py-4" colSpan={6}>
                  Loading your invoices…
                </td>
              </tr>
            ) : purchases.length === 0 ? (
              <tr>
                <td className="px-6 py-4" colSpan={6}>
                  No invoices yet.{' '}
                  <Link to="/plans" className="font-semibold text-teal-600 hover:underline">
                    Buy a plan
                  </Link>
                </td>
              </tr>
            ) : (
              purchases.map((purchase) => (
                <tr key={purchase._id || purchase.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-6 py-4 font-medium text-slate-900">{invoiceId(purchase)}</td>
                  <td className="px-6 py-4">{purchase.subscription_id?.plan_id?.name || '—'}</td>
                  <td className="px-6 py-4">₹{purchase.amount}</td>
                  <td className="px-6 py-4 capitalize">{purchase.payment_method || '—'}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        purchase.status === 'paid'
                          ? 'bg-teal-100 text-teal-800'
                          : purchase.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {formatStatus(purchase.status)}
                    </span>
                  </td>
                  <td className="px-6 py-4">{formatDate(purchase.createdAt || purchase.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={loadPurchases}
        className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Refresh billing history
      </button>
    </div>
  );
}
