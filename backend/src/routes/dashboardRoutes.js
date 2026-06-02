const express = require('express');
const User = require('../models/User');
const Purchase = require('../models/Purchase');
const Subscription = require('../models/Subscription');
const Organization = require('../models/Organization');
const Plan = require('../models/Plan');
const { auth } = require('../middleware/auth');
const { permit } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const router = express.Router();

function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

async function getMongoAdminOverview(adminUserId) {
  const monthStart = startOfMonth();
  const admin = await User.findById(adminUserId);

  if (!admin?.organization_id) {
    return {
      stats: { activeUsers: 0, monthlyRevenue: 0, paidOrders: 0 },
      users: [],
      recentUsers: [],
      recentPurchases: []
    };
  }

  const users = await User.find({
    organization_id: admin.organization_id,
    role: { $in: ['admin', 'user'] }
  })
    .select('-password')
    .sort({ createdAt: -1 });

  const subscriptionIds = await Subscription.find({ organization_id: admin.organization_id }).distinct('_id');

  let purchases = [];
  if (subscriptionIds.length > 0) {
    purchases = await Purchase.find({ subscription_id: { $in: subscriptionIds } })
      .sort({ createdAt: -1 })
      .populate('user_id', 'name email role')
      .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } });
  }

  const paidPurchases = purchases.filter((purchase) => purchase.status === 'paid');
  const monthlyRevenue = paidPurchases
    .filter((purchase) => purchase.createdAt >= monthStart)
    .reduce((sum, purchase) => sum + (purchase.amount || 0), 0);

  const mappedUsers = users.map((user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    organization_id: user.organization_id,
    created_at: user.createdAt
  }));

  return {
    stats: {
      activeUsers: users.length,
      monthlyRevenue,
      paidOrders: paidPurchases.length
    },
    users: mappedUsers,
    recentUsers: mappedUsers.slice(0, 10),
    recentPurchases: purchases.slice(0, 15)
  };
}

async function getMongoUserOverview(userId) {
  const currentUser = await User.findById(userId).select('-password');
  if (!currentUser) {
    return null;
  }

  const purchases = await Purchase.find({ user_id: currentUser._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } });

  const activeSubscription = currentUser.organization_id
    ? await Subscription.findOne({
        organization_id: currentUser.organization_id,
        status: 'active'
      }).populate('plan_id')
    : null;

  return {
    profile: {
      id: currentUser._id.toString(),
      name: currentUser.name,
      email: currentUser.email,
      role: currentUser.role,
      organization_id: currentUser.organization_id,
      created_at: currentUser.createdAt
    },
    currentPlan: activeSubscription?.plan_id?.name || 'None',
    purchases
  };
}

async function getMongoSuperAdminOverview() {
  const monthStart = startOfMonth();

  const users = await User.find({ role: { $ne: 'staff' } }).select('-password').sort({ createdAt: -1 });
  const organizations = await Organization.find({}).populate('owner_id', 'name email').sort({ createdAt: -1 });
  const purchases = await Purchase.find({})
    .sort({ createdAt: -1 })
    .populate('user_id', 'name email role')
    .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } });

  const paidPurchases = purchases.filter((purchase) => purchase.status === 'paid');
  const monthlyRevenue = paidPurchases
    .filter((purchase) => purchase.createdAt >= monthStart)
    .reduce((sum, purchase) => sum + (purchase.amount || 0), 0);

  const activeSubscriptions = await Subscription.countDocuments({ status: 'active' });
  const planCount = await Plan.countDocuments({ is_active: true });

  return {
    stats: {
      totalUsers: users.length,
      totalOrganizations: organizations.length,
      activePlans: planCount,
      monthlyRevenue,
      paidOrders: paidPurchases.length,
      activeSubscriptions
    },
    users: users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      organization_id: user.organization_id,
      created_at: user.createdAt
    })),
    organizations: organizations.map((org) => ({
      id: org._id.toString(),
      company_name: org.company_name,
      status: org.status,
      owner: org.owner_id ? { name: org.owner_id.name, email: org.owner_id.email } : null,
      created_at: org.createdAt
    })),
    recentUsers: users.slice(0, 15).map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.createdAt
    })),
    recentPurchases: purchases.slice(0, 20)
  };
}

router.get('/super-admin', auth, permit('super_admin'), async (req, res) => {
  try {
    if (!isMongoReady()) {
      const overview = await demoStore.getSuperAdminOverview();
      return res.json(overview);
    }

    const overview = await getMongoSuperAdminOverview();
    return res.json(overview);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load super admin dashboard', error: error.message });
  }
});

router.get('/admin', auth, permit('admin'), async (req, res) => {
  try {
    if (!isMongoReady()) {
      const overview = await demoStore.getAdminOverview(req.user.id);
      return res.json(overview);
    }

    const overview = await getMongoAdminOverview(req.user.id);
    return res.json(overview);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load admin dashboard', error: error.message });
  }
});

router.get('/user', auth, async (req, res) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ message: 'This view is only for user accounts' });
    }

    if (!isMongoReady()) {
      const overview = await demoStore.getUserOverview(req.user.id);
      if (!overview) {
        return res.status(404).json({ message: 'User not found' });
      }
      return res.json(overview);
    }

    const overview = await getMongoUserOverview(req.user.id);
    if (!overview) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.json(overview);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load user dashboard', error: error.message });
  }
});

module.exports = router;
