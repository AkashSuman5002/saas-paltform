const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Purchase = require('../models/Purchase');
const { auth } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const router = express.Router();

function hasPermission(user, permission) {
  if (user.role === 'admin' || user.role === 'super_admin') return true;
  return user.role === 'staff' && Array.isArray(user.permissions) && user.permissions.includes(permission);
}

function serializeUser(user) {
  const assignedStaff = user.assigned_staff_id;
  const assignedStaffId =
    assignedStaff && typeof assignedStaff === 'object'
      ? assignedStaff._id || assignedStaff.id
      : assignedStaff;

  return {
    id: (user._id || user.id).toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    organization_id: user.organization_id || user.organizationId || null,
    assigned_staff_id: assignedStaffId ? assignedStaffId.toString() : null,
    assigned_staff: assignedStaff && typeof assignedStaff === 'object'
      ? {
          id: (assignedStaff._id || assignedStaff.id).toString(),
          name: assignedStaff.name,
          email: assignedStaff.email
        }
      : null,
    created_at: user.created_at || user.createdAt,
    updated_at: user.updated_at || user.updatedAt
  };
}

function serializePurchase(purchase) {
  return {
    id: (purchase._id || purchase.id).toString(),
    amount: purchase.amount,
    payment_method: purchase.payment_method,
    transaction_id: purchase.transaction_id,
    status: purchase.status,
    created_at: purchase.created_at || purchase.createdAt,
    plan_name:
      purchase.subscription_id?.plan_id?.name ||
      purchase.subscription_id?.plan_name ||
      purchase.subscription?.plan_name ||
      null,
    plan_price:
      purchase.subscription_id?.plan_id?.price ||
      purchase.subscription_id?.plan_price ||
      purchase.subscription?.plan_price ||
      null
  };
}

async function resolveActor(req) {
  if (!isMongoReady()) {
    return demoStore.findUserById(req.user.id);
  }
  return User.findById(req.user.id).select('-password');
}

function canAccessUser(actor, target) {
  if (!actor || !target) return false;
  const targetAssignedStaff = target.assigned_staff_id;
  const targetAssignedStaffId =
    targetAssignedStaff && typeof targetAssignedStaff === 'object'
      ? targetAssignedStaff._id || targetAssignedStaff.id
      : targetAssignedStaff;

  if (actor.role === 'super_admin') return true;
  if (actor.role === 'admin') {
    return String(actor.organization_id || '') === String(target.organization_id || '');
  }
  if (actor.role === 'staff') {
    return (
      String(actor.organization_id || '') === String(target.organization_id || '') &&
      String(targetAssignedStaffId || '') === String(actor._id || actor.id)
    );
  }
  return false;
}

async function getDemoUserDetails(userId) {
  const user = await demoStore.findUserById(userId);
  if (!user || user.role !== 'user') return null;
  const purchases = await demoStore.listPurchasesForCustomer(userId);
  return { user, purchases };
}

router.post('/', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || !hasPermission(actor, 'users.create')) {
      return res.status(403).json({ message: 'You do not have permission to create users' });
    }

    const { name, email, password, role = 'user' } = req.body;
    const trimmedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!trimmedName || !normalizedEmail || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    if (role !== 'user') {
      return res.status(400).json({ message: 'Only user accounts can be created here' });
    }

    if (!actor.organization_id) {
      return res.status(400).json({ message: 'Your account has no organization. Register as admin first.' });
    }

    const assignedStaffId = actor.role === 'staff' ? actor.id || actor._id : req.body.assigned_staff_id || null;

    if (!isMongoReady()) {
      const existing = await demoStore.findUserByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ message: 'Email already exists' });
      }

      const hashed = await bcrypt.hash(password, 10);
      const user = await demoStore.createUser({
        name: trimmedName,
        email: normalizedEmail,
        password: hashed,
        role: 'user',
        assigned_staff_id: assignedStaffId,
        organization_id: actor.organization_id
      });

      return res.status(201).json({ message: 'User added to your organization', user: serializeUser(user) });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email already exists' });
    }

    if (assignedStaffId) {
      const staff = await User.findOne({
        _id: assignedStaffId,
        role: 'staff',
        organization_id: actor.organization_id
      });
      if (!staff) {
        return res.status(400).json({ message: 'Assigned staff member was not found' });
      }
    }

    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: 'user',
      assigned_staff_id: assignedStaffId,
      organization_id: actor.organization_id
    });

    return res.status(201).json({
      message: 'User added to your organization',
      user: serializeUser(user)
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add user', error: error.message });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || !hasPermission(actor, 'users.view')) {
      return res.status(403).json({ message: 'You do not have permission to view users' });
    }

    if (actor.role === 'super_admin') {
      if (!isMongoReady()) {
        const users = await demoStore.listAllUsers();
        return res.json({ users });
      }

      const users = await User.find({ role: { $ne: 'staff' } })
        .select('-password')
        .populate('assigned_staff_id', 'name email')
        .sort({ createdAt: -1 });
      return res.json({ users: users.map(serializeUser) });
    }

    if (!actor.organization_id) {
      return res.json({ users: [] });
    }

    if (!isMongoReady()) {
      const users =
        actor.role === 'staff'
          ? await demoStore.listAssignedUsers(actor.id)
          : await demoStore.listOrganizationUsers(actor.organization_id);
      return res.json({ users });
    }

    const query = {
      organization_id: actor.organization_id,
      role: { $in: ['admin', 'user'] }
    };

    if (actor.role === 'staff') {
      query.role = 'user';
      query.assigned_staff_id = actor._id;
    }

    const users = await User.find(query)
      .select('-password')
      .populate('assigned_staff_id', 'name email')
      .sort({ createdAt: -1 });

    return res.json({ users: users.map(serializeUser) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load users', error: error.message });
  }
});

router.get('/:userId', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || !hasPermission(actor, 'users.view')) {
      return res.status(403).json({ message: 'You do not have permission to view users' });
    }

    if (!isMongoReady()) {
      const details = await getDemoUserDetails(req.params.userId);
      if (!details || !canAccessUser(actor, details.user)) {
        return res.status(404).json({ message: 'User not found' });
      }
      return res.json({
        user: await demoStore.serializeUserWithStaff(details.user),
        purchases: details.purchases.map(serializePurchase)
      });
    }

    const target = await User.findById(req.params.userId).select('-password').populate('assigned_staff_id', 'name email');
    if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
      return res.status(404).json({ message: 'User not found' });
    }

    const purchases = await Purchase.find({ user_id: target._id })
      .sort({ createdAt: -1 })
      .populate({ path: 'subscription_id', populate: { path: 'plan_id', select: 'name price' } });

    return res.json({ user: serializeUser(target), purchases: purchases.map(serializePurchase) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load user detail', error: error.message });
  }
});

router.put('/:userId', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || !hasPermission(actor, 'users.edit')) {
      return res.status(403).json({ message: 'You do not have permission to edit users' });
    }

    if (!isMongoReady()) {
      const target = await demoStore.findUserById(req.params.userId);
      if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
        return res.status(404).json({ message: 'User not found' });
      }

      const updates = {};
      if (req.body.name) updates.name = String(req.body.name).trim();
      if (req.body.email) updates.email = String(req.body.email).trim().toLowerCase();
      if (actor.role !== 'staff' && Object.prototype.hasOwnProperty.call(req.body, 'assigned_staff_id')) {
        updates.assigned_staff_id = req.body.assigned_staff_id || null;
      }
      if (req.body.password) updates.password = await bcrypt.hash(String(req.body.password), 10);

      const updated = await demoStore.updateUser(req.params.userId, updates);
      return res.json({ message: 'User updated', user: await demoStore.serializeUserWithStaff(updated) });
    }

    const target = await User.findById(req.params.userId);
    if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (req.body.name) target.name = String(req.body.name).trim();
    if (req.body.email) target.email = String(req.body.email).trim().toLowerCase();
    if (req.body.password) target.password = String(req.body.password);

    if (actor.role !== 'staff' && Object.prototype.hasOwnProperty.call(req.body, 'assigned_staff_id')) {
      const assignedStaffId = req.body.assigned_staff_id || null;
      if (assignedStaffId) {
        const staff = await User.findOne({
          _id: assignedStaffId,
          role: 'staff',
          organization_id: target.organization_id
        });
        if (!staff) {
          return res.status(400).json({ message: 'Assigned staff member was not found' });
        }
      }
      target.assigned_staff_id = assignedStaffId;
    }

    await target.save();
    await target.populate('assigned_staff_id', 'name email');
    return res.json({ message: 'User updated', user: serializeUser(target) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update user', error: error.message });
  }
});

router.patch('/:userId/assign-staff', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || actor.role === 'staff' || !hasPermission(actor, 'users.edit')) {
      return res.status(403).json({ message: 'You do not have permission to assign staff' });
    }

    if (!isMongoReady()) {
      const target = await demoStore.findUserById(req.params.userId);
      if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
        return res.status(404).json({ message: 'User not found' });
      }

      const assignedStaffId = req.body.assigned_staff_id || null;
      if (assignedStaffId) {
        const staff = await demoStore.findUserById(assignedStaffId);
        if (!staff || staff.role !== 'staff' || String(staff.organization_id) !== String(target.organization_id)) {
          return res.status(400).json({ message: 'Assigned staff member was not found' });
        }
      }

      const updated = await demoStore.updateUser(req.params.userId, { assigned_staff_id: assignedStaffId });
      return res.json({ message: 'Staff assignment updated', user: await demoStore.serializeUserWithStaff(updated) });
    }

    const target = await User.findById(req.params.userId);
    if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
      return res.status(404).json({ message: 'User not found' });
    }

    const assignedStaffId = req.body.assigned_staff_id || null;
    if (assignedStaffId) {
      const staff = await User.findOne({
        _id: assignedStaffId,
        role: 'staff',
        organization_id: target.organization_id
      });
      if (!staff) {
        return res.status(400).json({ message: 'Assigned staff member was not found' });
      }
    }

    target.assigned_staff_id = assignedStaffId;
    await target.save();
    await target.populate('assigned_staff_id', 'name email');
    return res.json({ message: 'Staff assignment updated', user: serializeUser(target) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to assign staff', error: error.message });
  }
});

router.delete('/:userId', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || !hasPermission(actor, 'users.delete')) {
      return res.status(403).json({ message: 'You do not have permission to delete users' });
    }

    if (!isMongoReady()) {
      const target = await demoStore.findUserById(req.params.userId);
      if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
        return res.status(404).json({ message: 'User not found' });
      }
      await demoStore.deleteUser(req.params.userId);
      return res.json({ message: 'User deleted' });
    }

    const target = await User.findById(req.params.userId);
    if (!target || target.role !== 'user' || !canAccessUser(actor, target)) {
      return res.status(404).json({ message: 'User not found' });
    }

    await User.deleteOne({ _id: target._id });
    return res.json({ message: 'User deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete user', error: error.message });
  }
});

module.exports = router;
