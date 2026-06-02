const crypto = require('crypto');

function isPlaceholder(value) {
  const v = String(value || '').trim();
  if (!v) return true;
  return /xxxx|REPLACE|PASTE|your_razorpay|your_secret/i.test(v);
}

function isValidKeyId(keyId) {
  return /^rzp_(test|live)_[a-zA-Z0-9]+$/i.test(String(keyId || '').trim());
}

function isRazorpayConfigured() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return Boolean(
    id &&
    secret &&
    !isPlaceholder(id) &&
    !isPlaceholder(secret) &&
    isValidKeyId(id) &&
    String(secret).trim().length >= 16
  );
}

function getRazorpaySetupHint() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return 'Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env (Test keys from dashboard.razorpay.com → API Keys).';
  }
  if (!isValidKeyId(process.env.RAZORPAY_KEY_ID)) {
    return 'RAZORPAY_KEY_ID must look like rzp_test_xxxxxxxx (copy from Razorpay Dashboard → API Keys → Test mode).';
  }
  return 'Check RAZORPAY_KEY_SECRET matches your Key ID in Razorpay Dashboard.';
}

function getRazorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID || '';
}

/** International Visa/Mastercard/Amex on INR orders (enable in Razorpay Dashboard too). */
function isInternationalCardsEnabled() {
  return process.env.RAZORPAY_INTERNATIONAL_CARDS === 'true';
}

function getRazorpayClient() {
  if (!isRazorpayConfigured()) {
    return null;
  }
  // eslint-disable-next-line global-require
  const Razorpay = require('razorpay');
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

/** INR rupees → paise (Razorpay minimum 100 paise = ₹1) */
function toPaise(rupees) {
  const amount = Math.round(Number(rupees) * 100);
  return Math.max(amount, 100);
}

async function createOrder({ amountInRupees, receipt, notes = {} }) {
  const client = getRazorpayClient();
  if (!client) {
    throw new Error('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env');
  }

  const orderNotes = { ...notes };
  if (isInternationalCardsEnabled()) {
    orderNotes.accept_international_cards = 'true';
  }

  try {
    return await client.orders.create({
      amount: toPaise(amountInRupees),
      currency: 'INR',
      receipt: String(receipt).slice(0, 40),
      notes: orderNotes
    });
  } catch (error) {
    const detail = error?.error?.description || error?.description || error?.message;
    const wrapped = new Error(detail || 'Razorpay order creation failed');
    wrapped.razorpayCode = error?.error?.code;
    throw wrapped;
  }
}

function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!isRazorpayConfigured()) {
    return false;
  }

  const body = `${orderId}|${paymentId}`;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature || ''));
  } catch {
    return false;
  }
}

module.exports = {
  isRazorpayConfigured,
  getRazorpayKeyId,
  getRazorpaySetupHint,
  isInternationalCardsEnabled,
  createOrder,
  verifyPaymentSignature,
  toPaise
};
