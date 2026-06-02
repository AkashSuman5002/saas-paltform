const express = require('express');
const Subscription = require('../models/Subscription');
const Purchase = require('../models/Purchase');
const Plan = require('../models/Plan');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { auth } = require('../middleware/auth');
const { requireBuyer } = require('../middleware/requireBuyer');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const router = express.Router();

const { getDemoPlanById } = require('../data/plansCatalog');

async function ensureMongoOrganization(user) {
  if (user.organization_id) {
    return user;
  }

  const organization = await Organization.create({
    company_name: `${user.name}'s Workspace`,
    owner_id: user._id
  });

  user.organization_id = organization._id;
  await user.save();
  return user;
}

async function ensureDemoOrganization(user) {
  if (user.organization_id) {
    return user;
  }

  const organization = await demoStore.createOrganization({
    company_name: `${user.name}'s Workspace`,
    owner_id: user.id
  });

  return demoStore.updateUser(user.id, { organization_id: organization.id });
}

router.get('/current', auth, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const user = await demoStore.findUserById(req.user.id);
      if (!user?.organization_id) {
        return res.json({ subscription: null });
      }

      const subscription = await demoStore.findActiveSubscription(user.organization_id);
      return res.json({ subscription });
    }

    const user = await User.findById(req.user.id);
    if (!user || !user.organization_id) {
      return res.json({ subscription: null });
    }

    const subscription = await Subscription.findOne({
      organization_id: user.organization_id,
      status: 'active'
    }).populate('plan_id');

    return res.json({ subscription });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load subscription', error: error.message });
  }
});

router.post('/checkout', auth, requireBuyer, async (req, res) => {
  try {
    const { planId } = req.body;

    if (!isMongoReady()) {
      let user = await demoStore.findUserById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      user = await ensureDemoOrganization(user);

      const plan = getDemoPlanById(planId);
      if (!plan) {
        return res.status(404).json({ message: 'Plan not found' });
      }

      const subscription = await demoStore.createSubscription({
        organization_id: user.organization_id,
        plan_id: plan._id,
        plan_name: plan.name,
        plan_price: plan.price,
        status: 'pending'
      });

      const purchase = await demoStore.createPurchase({
        user_id: user.id,
        subscription_id: subscription.id,
        amount: plan.price,
        payment_method: 'razorpay',
        transaction_id: `txn_${Date.now()}`,
        status: 'pending'
      });

      return res.status(201).json({
        message: 'Checkout created',
        checkout: {
          subscription,
          purchase: { ...purchase, _id: purchase.id }
        }
      });
    }

    let user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user = await ensureMongoOrganization(user);

    const plan = await Plan.findById(planId);
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    const subscription = await Subscription.create({
      organization_id: user.organization_id,
      plan_id: plan._id,
      end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: 'pending'
    });

    const purchase = await Purchase.create({
      user_id: user._id,
      subscription_id: subscription._id,
      amount: plan.price,
      payment_method: 'razorpay',
      transaction_id: `txn_${Date.now()}`,
      status: 'pending'
    });

    return res.status(201).json({
      message: 'Checkout created',
      checkout: { subscription, purchase }
    });
  } catch (error) {
    return res.status(500).json({ message: 'Checkout failed', error: error.message });
  }
});

function validatePayment(paymentMethod, details, amount) {
  if (paymentMethod === 'free' && amount === 0) {
    return { ok: true, transactionId: `free_${Date.now()}` };
  }
  if (amount === 0) {
    return { ok: true, transactionId: `free_${Date.now()}` };
  }

  if (!paymentMethod) {
    return { ok: false, message: 'Select a payment method' };
  }

  if (paymentMethod === 'card') {
    const digits = String(details.cardNumber || '').replace(/\s/g, '');
    if (digits.length < 15 || digits.length > 19) {
      return { ok: false, message: 'Enter a valid card number (Indian or international)' };
    }
    if (!/^\d+$/.test(digits)) {
      return { ok: false, message: 'Card number must contain digits only' };
    }
    if (!details.nameOnCard?.trim()) {
      return { ok: false, message: 'Enter name on card' };
    }
    if (!/^\d{2}\/\d{2}$/.test(String(details.expiry || '').trim())) {
      return { ok: false, message: 'Expiry must be MM/YY' };
    }
    if (!/^\d{3,4}$/.test(String(details.cvv || ''))) {
      return { ok: false, message: 'Enter a valid CVV' };
    }
    return { ok: true, transactionId: `card_${digits.slice(-4)}_${Date.now()}` };
  }

  if (paymentMethod === 'upi') {
    const upiId = String(details.upiId || '').trim();
    if (!/^[\w.-]+@[\w.-]+$/.test(upiId)) {
      return { ok: false, message: 'Enter a valid UPI ID (e.g. name@upi)' };
    }
    return { ok: true, transactionId: `upi_${Date.now()}` };
  }

  if (paymentMethod === 'netbanking') {
    if (!details.bank?.trim()) {
      return { ok: false, message: 'Select your bank' };
    }
    return { ok: true, transactionId: `nb_${Date.now()}` };
  }

  if (paymentMethod === 'wallet') {
    if (!details.wallet?.trim()) {
      return { ok: false, message: 'Select a wallet' };
    }
    return { ok: true, transactionId: `wallet_${Date.now()}` };
  }

  return { ok: false, message: 'Unsupported payment method' };
}

router.get('/checkout/:purchaseId', auth, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const purchase = await demoStore.findPurchaseById(req.params.purchaseId);
      if (!purchase || purchase.user_id !== req.user.id) {
        return res.status(404).json({ message: 'Checkout not found' });
      }
      if (purchase.status !== 'pending') {
        return res.status(400).json({ message: 'This order is already completed' });
      }
      return res.json({ checkout: { purchase } });
    }

    const purchase = await Purchase.findById(req.params.purchaseId)
      .populate({ path: 'subscription_id', populate: { path: 'plan_id' } });

    if (!purchase || purchase.user_id.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Checkout not found' });
    }
    if (purchase.status !== 'pending') {
      return res.status(400).json({ message: 'This order is already completed' });
    }

    return res.json({ checkout: { purchase } });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load checkout', error: error.message });
  }
});

router.post('/pay/:purchaseId', auth, requireBuyer, async (req, res) => {
  try {
    const { paymentMethod, details = {} } = req.body;

    if (!isMongoReady()) {
      const purchase = await demoStore.findPurchaseById(req.params.purchaseId);
      if (!purchase || purchase.user_id !== req.user.id) {
        return res.status(404).json({ message: 'Purchase not found' });
      }
      if (purchase.status !== 'pending') {
        return res.status(400).json({ message: 'This order is already paid' });
      }

      const amount = purchase.subscription_id?.plan_id?.price ?? purchase.amount ?? 0;
      const validation = validatePayment(paymentMethod, details, amount);
      if (!validation.ok) {
        return res.status(400).json({ message: validation.message });
      }

      const paid = await demoStore.completePurchasePayment(req.params.purchaseId, {
        paymentMethod,
        transactionId: validation.transactionId
      });

      return res.json({ message: 'Payment successful', purchase: paid, subscription: paid.subscription });
    }

    const purchase = await Purchase.findById(req.params.purchaseId).populate({
      path: 'subscription_id',
      populate: { path: 'plan_id' }
    });

    if (!purchase || purchase.user_id.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Purchase not found' });
    }
    if (purchase.status !== 'pending') {
      return res.status(400).json({ message: 'This order is already paid' });
    }

    const amount = purchase.subscription_id?.plan_id?.price ?? purchase.amount ?? 0;
    const validation = validatePayment(paymentMethod, details, amount);
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }

    purchase.status = 'paid';
    purchase.payment_method = paymentMethod;
    purchase.transaction_id = validation.transactionId;
    await purchase.save();

    const subscription = await Subscription.findById(purchase.subscription_id._id);
    subscription.status = 'active';
    await subscription.save();

    return res.json({ message: 'Payment successful', purchase, subscription });
  } catch (error) {
    return res.status(500).json({ message: 'Payment failed', error: error.message });
  }
});

router.post('/activate/:purchaseId', auth, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const purchase = await demoStore.activatePurchase(req.params.purchaseId);
      if (!purchase) {
        return res.status(404).json({ message: 'Purchase not found' });
      }

      return res.json({ purchase, subscription: purchase.subscription });
    }

    const purchase = await Purchase.findById(req.params.purchaseId).populate('subscription_id');
    if (!purchase) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    purchase.status = 'paid';
    await purchase.save();

    const subscription = await Subscription.findById(purchase.subscription_id._id);
    subscription.status = 'active';
    await subscription.save();

    return res.json({ purchase, subscription });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to activate subscription', error: error.message });
  }
});

module.exports = router;
