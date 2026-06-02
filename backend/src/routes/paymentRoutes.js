const express = require('express');
const Purchase = require('../models/Purchase');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { requireBuyer } = require('../middleware/requireBuyer');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');
const {
  isRazorpayConfigured,
  getRazorpayKeyId,
  getRazorpaySetupHint,
  isInternationalCardsEnabled,
  createOrder,
  verifyPaymentSignature
} = require('../lib/razorpay');
const { completePurchasePayment } = require('../services/completePurchase');

const router = express.Router();

router.get('/config', (_req, res) => {
  const configured = isRazorpayConfigured();
  res.json({
    razorpayEnabled: configured,
    keyId: configured ? getRazorpayKeyId() : null,
    currency: 'INR',
    internationalCards: isInternationalCardsEnabled(),
    setupHint: configured ? null : getRazorpaySetupHint()
  });
});

async function loadPendingPurchase(purchaseId, userId) {
  if (!isMongoReady()) {
    const purchase = await demoStore.findPurchaseById(purchaseId);
    if (!purchase || purchase.user_id !== userId) {
      return null;
    }
    if (purchase.status !== 'pending') {
      return { error: 'This order is already paid', status: 400 };
    }
    return { purchase, amount: purchase.amount ?? purchase.subscription_id?.plan_id?.price ?? 0 };
  }

  const purchase = await Purchase.findById(purchaseId).populate({
    path: 'subscription_id',
    populate: { path: 'plan_id' }
  });

  if (!purchase || purchase.user_id.toString() !== userId) {
    return null;
  }
  if (purchase.status !== 'pending') {
    return { error: 'This order is already paid', status: 400 };
  }

  const amount = purchase.subscription_id?.plan_id?.price ?? purchase.amount ?? 0;
  return { purchase, amount };
}

router.post('/razorpay/order/:purchaseId', auth, requireBuyer, async (req, res) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        message: 'Razorpay is not configured',
        hint: getRazorpaySetupHint()
      });
    }

    const loaded = await loadPendingPurchase(req.params.purchaseId, req.user.id);
    if (!loaded) {
      return res.status(404).json({ message: 'Purchase not found' });
    }
    if (loaded.error) {
      return res.status(loaded.status).json({ message: loaded.error });
    }

    const { purchase, amount } = loaded;
    if (amount === 0) {
      return res.status(400).json({ message: 'Use free activation for zero-amount plans' });
    }

    const order = await createOrder({
      amountInRupees: amount,
      receipt: `purchase_${req.params.purchaseId}`.slice(0, 40),
      notes: {
        purchaseId: String(req.params.purchaseId),
        userId: String(req.user.id)
      }
    });

    if (isMongoReady()) {
      await Purchase.findByIdAndUpdate(req.params.purchaseId, {
        razorpay_order_id: order.id
      });
    }

    let userName = req.user.id;
    let userEmail = '';
    if (isMongoReady()) {
      const user = await User.findById(req.user.id).select('name email');
      userName = user?.name || userName;
      userEmail = user?.email || '';
    } else {
      const user = await demoStore.findUserById(req.user.id);
      userName = user?.name || userName;
      userEmail = user?.email || '';
    }

    return res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: getRazorpayKeyId(),
      purchaseId: req.params.purchaseId,
      internationalCards: isInternationalCardsEnabled(),
      prefill: {
        name: userName,
        email: userEmail
      }
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || 'Could not create Razorpay order',
      hint: getRazorpaySetupHint(),
      code: error.razorpayCode || null
    });
  }
});

router.post('/razorpay/verify/:purchaseId', auth, requireBuyer, async (req, res) => {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({ message: 'Razorpay is not configured' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay payment details' });
    }

    const valid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature
    });

    if (!valid) {
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    const loaded = await loadPendingPurchase(req.params.purchaseId, req.user.id);
    if (!loaded) {
      return res.status(404).json({ message: 'Purchase not found' });
    }
    if (loaded.error) {
      return res.status(loaded.status).json({ message: loaded.error });
    }

    const result = await completePurchasePayment(req.params.purchaseId, {
      paymentMethod: 'razorpay',
      transactionId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id
    });

    if (!result) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    return res.json({
      message: 'Payment successful',
      purchase: result.purchase,
      subscription: result.subscription
    });
  } catch (error) {
    return res.status(500).json({ message: 'Payment verification failed', error: error.message });
  }
});

module.exports = router;
