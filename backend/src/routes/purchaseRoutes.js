const express = require('express');
const Purchase = require('../models/Purchase');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const { auth, permit } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const purchases = await demoStore.listPurchasesForUser(req.user.id, req.user.role);
      return res.json({ purchases });
    }

    const user = await User.findById(req.user.id);

    let purchases;

    if (req.user.role === 'super_admin') {
      purchases = await Purchase.find({}).sort({ createdAt: -1 })
        .populate('user_id', 'name email role')
        .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } });
    } else if (req.user.role === 'admin') {
      const subs = await Subscription.find({ organization_id: user.organization_id }).select('_id');
      const subIds = subs.map((s) => s._id);
      purchases =
        subIds.length > 0
          ? await Purchase.find({ subscription_id: { $in: subIds } })
              .sort({ createdAt: -1 })
              .populate('user_id', 'name email role')
              .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } })
          : [];
    } else {
      purchases = await Purchase.find({ user_id: user._id }).sort({ createdAt: -1 })
        .populate('user_id', 'name email')
        .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } });
    }

    return res.json({ purchases });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load purchases', error: error.message });
  }
});

router.patch('/:id/status', auth, permit('super_admin', 'admin'), async (req, res) => {
  try {
    const purchase = await Purchase.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    return res.json({ purchase });
  } catch (error) {
    return res.status(400).json({ message: 'Unable to update purchase', error: error.message });
  }
});

module.exports = router;