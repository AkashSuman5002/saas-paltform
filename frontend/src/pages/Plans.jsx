import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import http from '../api/http';
import { useAuth } from '../context/AuthContext';

export default function Plans() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [buyingId, setBuyingId] = useState(null);

  useEffect(() => {
    http
      .get('/plans')
      .then((res) => setPlans(res.data.plans || []))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  const buyPlan = async (plan) => {
    if (!user) {
      setMessage('Please sign in to purchase a plan.');
      navigate('/login');
      return;
    }

    setBuyingId(plan._id);
    setMessage('');

    try {
      const checkoutResponse = await http.post('/subscriptions/checkout', { planId: plan._id });
      const purchase = checkoutResponse.data.checkout?.purchase;
      const purchaseId = purchase?._id || purchase?.id;

      if (!purchaseId) {
        setMessage('Could not start checkout. Please try again.');
        return;
      }

      navigate(`/checkout/${purchaseId}`, { state: { plan } });
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to start checkout');
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-orange-500">Plans</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">Subscription plans</h1>
        <p className="mt-2 text-sm text-slate-600">
          Choose a plan — pay with UPI, Indian cards, or international Visa/Mastercard via Razorpay.
        </p>
      </div>
      {message ? <div className="rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white">{message}</div> : null}
      {loading ? <div className="text-slate-600">Loading plans...</div> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {plans.map((plan) => {
          const isAddon = (plan.features || [])[0]?.startsWith('Add-on:');
          return (
          <article
            key={plan._id || plan.name}
            className={`glass rounded-3xl p-6 shadow-glow ${isAddon ? 'ring-2 ring-orange-200' : ''}`}
          >
            {isAddon ? (
              <span className="rounded-full bg-orange-100 px-2 py-1 text-xs font-semibold text-orange-800">
                Add-on
              </span>
            ) : null}
            <h2 className={`font-bold text-slate-900 ${isAddon ? 'mt-2 text-lg' : 'text-xl'}`}>{plan.name}</h2>
            <p className="mt-2 text-3xl font-black text-slate-900">
              {plan.price === 0 ? '₹0' : `₹${plan.price}`}
              {plan.billing_cycle === 'monthly' ? '/month' : ''}
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              {(plan.features || []).map((feature) => (
                <li key={feature}>• {feature}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => buyPlan(plan)}
              disabled={authLoading || buyingId === plan._id}
              className="mt-6 w-full rounded-2xl bg-teal-600 px-4 py-3 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {buyingId === plan._id ? 'Starting checkout...' : 'Buy now'}
            </button>
          </article>
        );
        })}
      </div>
    </div>
  );
}
