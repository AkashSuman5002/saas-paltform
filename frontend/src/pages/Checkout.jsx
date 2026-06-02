import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import http from '../api/http';
import { loadRazorpayScript, openRazorpayCheckout } from '../utils/razorpay';

const DEMO_PAYMENT_METHODS = [
  { id: 'card', label: 'Card', icon: '💳' },
  { id: 'upi', label: 'UPI', icon: '📱' },
  { id: 'netbanking', label: 'Net Banking', icon: '🏦' },
  { id: 'wallet', label: 'Wallet', icon: '👛' }
];

const BANKS = ['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank'];
const WALLETS = ['PhonePe', 'Paytm', 'Google Pay', 'Amazon Pay'];

function formatCardNumber(value) {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export default function Checkout() {
  const { purchaseId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [method, setMethod] = useState('card');
  const [checkout, setCheckout] = useState(null);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [internationalCards, setInternationalCards] = useState(false);
  const [razorpayHint, setRazorpayHint] = useState('');

  const [card, setCard] = useState({ cardNumber: '', nameOnCard: '', expiry: '', cvv: '' });
  const [upiId, setUpiId] = useState('');
  const [bank, setBank] = useState('');
  const [wallet, setWallet] = useState('');

  const planFromState = location.state?.plan;
  const purchase = checkout?.purchase;
  const planName =
    planFromState?.name ||
    purchase?.subscription_id?.plan_id?.name ||
    'Subscription plan';
  const amount =
    planFromState?.price ??
    purchase?.subscription_id?.plan_id?.price ??
    purchase?.amount ??
    0;

  useEffect(() => {
    Promise.all([
      http.get(`/subscriptions/checkout/${purchaseId}`),
      http.get('/payments/config').catch(() => ({ data: { razorpayEnabled: false } }))
    ])
      .then(([checkoutRes, configRes]) => {
        setCheckout(checkoutRes.data.checkout);
        setRazorpayEnabled(Boolean(configRes.data?.razorpayEnabled));
        setInternationalCards(configRes.data?.internationalCards === true);
        setRazorpayHint(configRes.data?.setupHint || '');
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Unable to load checkout');
      })
      .finally(() => setLoading(false));
  }, [purchaseId]);

  const finishSuccess = () => {
    navigate('/billing', {
      state: { paymentSuccess: true, planName, amount }
    });
  };

  const handleRazorpayPay = async () => {
    setError('');
    setPaying(true);

    try {
      const scriptOk = await loadRazorpayScript();
      if (!scriptOk) {
        setError('Could not load Razorpay. Check your internet connection.');
        return;
      }

      const orderRes = await http.post(`/payments/razorpay/order/${purchaseId}`);
      const order = orderRes.data;

      openRazorpayCheckout({
        order,
        keyId: order.keyId,
        prefill: order.prefill,
        internationalCards: order.internationalCards !== false,
        onSuccess: async (response) => {
          try {
            await http.post(`/payments/razorpay/verify/${purchaseId}`, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });
            finishSuccess();
          } catch (verifyErr) {
            setError(verifyErr.response?.data?.message || 'Payment verification failed');
          } finally {
            setPaying(false);
          }
        },
        onDismiss: (message) => {
          setPaying(false);
          if (message && typeof message === 'string') {
            setError(message);
          }
        }
      });
    } catch (err) {
      const data = err.response?.data;
      const hint = data?.hint ? ` ${data.hint}` : '';
      setError((data?.message || 'Could not start Razorpay payment') + hint);
      setPaying(false);
    }
  };

  const handleDemoPay = async (event) => {
    event.preventDefault();
    setError('');
    setPaying(true);

    let details = {};
    if (method === 'card') {
      details = card;
    } else if (method === 'upi') {
      details = { upiId };
    } else if (method === 'netbanking') {
      details = { bank };
    } else if (method === 'wallet') {
      details = { wallet };
    }

    try {
      await http.post(`/subscriptions/pay/${purchaseId}`, {
        paymentMethod: amount === 0 ? 'free' : method,
        details
      });
      finishSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <div className="text-slate-600">Loading checkout...</div>;
  }

  if (error && !checkout) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        <Link to="/plans" className="font-semibold text-teal-600 hover:underline">
          Back to plans
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-600">Checkout</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900">Complete your payment</h1>
        <p className="mt-2 text-sm text-slate-600">
          {razorpayEnabled
            ? 'Pay securely with Razorpay using enabled payment methods.'
            : 'Razorpay keys not set — using demo payment flow for learning.'}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <aside className="glass h-fit rounded-3xl p-6 shadow-glow">
          <h2 className="text-lg font-bold text-slate-900">Order summary</h2>
          <p className="mt-4 text-sm text-slate-600">Plan</p>
          <p className="text-xl font-bold text-slate-900">{planName}</p>
          <div className="mt-6 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span>{amount === 0 ? '₹0' : `₹${amount}`}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-lg font-black text-slate-900">
              <span>Total</span>
              <span>{amount === 0 ? 'Free' : `₹${amount}`}</span>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">Order ID: {purchaseId}</p>
        </aside>

        <div className="glass rounded-3xl p-6 shadow-glow">
          {amount === 0 ? (
            <form onSubmit={handleDemoPay} className="space-y-4">
              <p className="text-sm text-slate-700">No payment is required for this plan.</p>
              <button
                type="submit"
                disabled={paying}
                className="w-full rounded-2xl bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-500 disabled:opacity-60"
              >
                {paying ? 'Activating...' : 'Activate free plan'}
              </button>
            </form>
          ) : razorpayEnabled ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-teal-100 bg-teal-50/80 px-4 py-3 text-sm text-teal-900">
                {internationalCards
                  ? 'Pay in Razorpay with UPI, cards, net banking, or wallet.'
                  : 'International cards are off for this Razorpay account. Use UPI, net banking, or wallet.'}
              </div>
              <button
                type="button"
                onClick={handleRazorpayPay}
                disabled={paying}
                className="w-full rounded-2xl bg-teal-600 px-4 py-3 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {paying ? 'Opening Razorpay...' : `Pay ₹${amount} with Razorpay`}
              </button>
              <p className="text-xs text-slate-500">
                Test mode: use Razorpay test keys from dashboard.razorpay.com → API Keys.
              </p>
            </div>
          ) : (
            <form onSubmit={handleDemoPay}>
              {razorpayHint ? (
                <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <p className="font-semibold">Razorpay not set up yet</p>
                  <p className="mt-1">{razorpayHint}</p>
                  <p className="mt-2 text-xs">Using demo payment below until real test keys are in .env</p>
                </div>
              ) : null}
              <p className="text-sm font-semibold text-slate-700">Demo payment method</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DEMO_PAYMENT_METHODS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMethod(item.id)}
                    className={`rounded-2xl border px-3 py-3 text-sm font-medium transition ${
                      method === item.id
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-lg">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 space-y-4">
                {method === 'card' && (
                  <>
                    <input
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                      placeholder="Card number"
                      value={card.cardNumber}
                      onChange={(e) => setCard((c) => ({ ...c, cardNumber: formatCardNumber(e.target.value) }))}
                      inputMode="numeric"
                      required
                    />
                    <input
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                      placeholder="Name on card"
                      value={card.nameOnCard}
                      onChange={(e) => setCard((c) => ({ ...c, nameOnCard: e.target.value }))}
                      required
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                        placeholder="MM/YY"
                        value={card.expiry}
                        onChange={(e) => setCard((c) => ({ ...c, expiry: e.target.value }))}
                        maxLength={5}
                        required
                      />
                      <input
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                        placeholder="CVV"
                        type="password"
                        value={card.cvv}
                        onChange={(e) =>
                          setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }))
                        }
                        required
                      />
                    </div>
                  </>
                )}

                {method === 'upi' && (
                  <input
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                    placeholder="UPI ID (e.g. yourname@upi)"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    required
                  />
                )}

                {method === 'netbanking' && (
                  <select
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                    value={bank}
                    onChange={(e) => setBank(e.target.value)}
                    required
                  >
                    <option value="">Select your bank</option>
                    {BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                )}

                {method === 'wallet' && (
                  <select
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                    value={wallet}
                    onChange={(e) => setWallet(e.target.value)}
                    required
                  >
                    <option value="">Select wallet</option>
                    {WALLETS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="submit"
                disabled={paying}
                className="mt-6 w-full rounded-2xl bg-teal-600 px-4 py-3 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {paying ? 'Processing...' : `Pay ₹${amount} (demo)`}
              </button>
            </form>
          )}

          {error ? <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

          <Link to="/plans" className="mt-4 inline-block text-sm font-medium text-slate-600 hover:text-slate-900">
            ← Back to plans
          </Link>
        </div>
      </div>
    </div>
  );
}
