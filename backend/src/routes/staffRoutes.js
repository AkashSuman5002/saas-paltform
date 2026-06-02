const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { auth, permit } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');
const { STAFF_PERMISSIONS } = require('../constants/staffPermissions');

const router = express.Router();

function normalizePermissions(input) {
  const incoming = Array.isArray(input) ? input : [];
  const deduped = [...new Set(incoming.map((item) => String(item || '').trim()).filter(Boolean))];
  return deduped.filter((permission) => STAFF_PERMISSIONS.includes(permission));
}

function serializeStaff(user) {
  return {
    id: (user._id || user.id).toString(),
    full_name: user.name,
    email: user.email,
    role: 'staff',
    status: user.status || 'active',
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    organization_id: user.organization_id || null,
    created_at: user.created_at || user.createdAt,
    updated_at: user.updated_at || user.updatedAt
  };
}

async function resolveActor(req) {
  if (!isMongoReady()) {
    return demoStore.findUserById(req.user.id);
  }
  return User.findById(req.user.id).select('_id role organization_id');
}

function canAccessStaff(actor, targetOrganizationId) {
  if (!actor) return false;
  if (actor.role === 'super_admin') return true;
  if (actor.role !== 'admin') return false;
  if (!actor.organization_id) return false;
  return String(actor.organization_id) === String(targetOrganizationId || actor.organization_id);
}

router.get('/permissions', auth, permit('admin', 'super_admin'), (_req, res) => {
  res.json({ permissions: STAFF_PERMISSIONS });
});

router.get('/', auth, permit('admin', 'super_admin'), async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor) {
      return res.status(404).json({ message: 'Current user not found' });
    }

    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'all').trim();
    const permission = String(req.query.permission || '').trim();

    if (!isMongoReady()) {
      const organizationId = actor.role === 'super_admin' ? null : actor.organization_id;
      const staff = await demoStore.listStaff({ organizationId, search, status, permission });
      return res.json({ staff });
    }

    const query = { role: 'staff' };
    if (actor.role !== 'super_admin') {
      query.organization_id = actor.organization_id;
    }
    if (status === 'active' || status === 'inactive') {
      query.status = status;
    }
    if (permission) {
      query.permissions = permission;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const staff = await User.find(query).select('-password').sort({ createdAt: -1 });
    return res.json({ staff: staff.map(serializeStaff) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load staff', error: error.message });
  }
});

router.post('/', auth, permit('admin', 'super_admin'), async (req, res) => {
  try {
    const actor = await resolveActor(req);
    const fullName = String(req.body.full_name || req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const status = req.body.status === 'inactive' ? 'inactive' : 'active';
    const permissions = normalizePermissions(req.body.permissions);

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required' });
    }

    if (!actor) {
      return res.status(404).json({ message: 'Current user not found' });
    }

    const organizationId =
      actor.role === 'super_admin'
        ? String(req.body.organization_id || '').trim() || null
        : actor.organization_id;

    if (!organizationId) {
      return res.status(400).json({ message: 'Organization is required to create staff' });
    }

    if (!canAccessStaff(actor, organizationId)) {
      return res.status(403).json({ message: 'You cannot create staff for this organization' });
    }

    if (!isMongoReady()) {
      const existing = await demoStore.findUserByEmail(email);
      if (existing) {
        return res.status(409).json({ message: 'Email already exists' });
      }

      const hashed = await bcrypt.hash(password, 10);
      const created = await demoStore.createUser({
        name: fullName,
        email,
        password: hashed,
        role: 'staff',
        status,
        permissions,
        organization_id: organizationId
      });
      return res.status(201).json({ message: 'Staff created', staff: serializeStaff(created) });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'Email already exists' });
    }

    const created = await User.create({
      name: fullName,
      email,
      password,
      role: 'staff',
      status,
      permissions,
      organization_id: organizationId
    });

    return res.status(201).json({ message: 'Staff created', staff: serializeStaff(created) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create staff', error: error.message });
  }
});

router.put('/:staffId', auth, permit('admin', 'super_admin'), async (req, res) => {
  try {
    const actor = await resolveActor(req);

    if (!isMongoReady()) {
      const target = await demoStore.findUserById(req.params.staffId);
      if (!target || target.role !== 'staff') {
        return res.status(404).json({ message: 'Staff member not found' });
      }
      if (!canAccessStaff(actor, target.organization_id)) {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const updates = {};
      if (req.body.full_name || req.body.name) updates.name = String(req.body.full_name || req.body.name).trim();
      if (req.body.email) updates.email = String(req.body.email).trim().toLowerCase();
      if (req.body.status) updates.status = req.body.status === 'inactive' ? 'inactive' : 'active';
      if (Array.isArray(req.body.permissions)) updates.permissions = normalizePermissions(req.body.permissions);
      if (req.body.password) updates.password = await bcrypt.hash(String(req.body.password), 10);

      const updated = await demoStore.updateUser(req.params.staffId, updates);
      return res.json({ message: 'Staff updated', staff: serializeStaff(updated) });
    }

    const target = await User.findById(req.params.staffId);
    if (!target || target.role !== 'staff') {
      return res.status(404).json({ message: 'Staff member not found' });
    }
    if (!canAccessStaff(actor, target.organization_id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (req.body.full_name || req.body.name) target.name = String(req.body.full_name || req.body.name).trim();
    if (req.body.email) target.email = String(req.body.email).trim().toLowerCase();
    if (req.body.status) target.status = req.body.status === 'inactive' ? 'inactive' : 'active';
    if (Array.isArray(req.body.permissions)) target.permissions = normalizePermissions(req.body.permissions);
    if (req.body.password) target.password = String(req.body.password);

    await target.save();
    return res.json({ message: 'Staff updated', staff: serializeStaff(target) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update staff', error: error.message });
  }
});

router.patch('/:staffId/status', auth, permit('admin', 'super_admin'), async (req, res) => {
  try {
    const actor = await resolveActor(req);
    const status = req.body.status === 'inactive' ? 'inactive' : 'active';

    if (!isMongoReady()) {
      const target = await demoStore.findUserById(req.params.staffId);
      if (!target || target.role !== 'staff') {
        return res.status(404).json({ message: 'Staff member not found' });
      }
      if (!canAccessStaff(actor, target.organization_id)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      const updated = await demoStore.updateUser(req.params.staffId, { status });
      return res.json({ message: `Staff ${status}`, staff: serializeStaff(updated) });
    }

    const target = await User.findById(req.params.staffId);
    if (!target || target.role !== 'staff') {
      return res.status(404).json({ message: 'Staff member not found' });
    }
    if (!canAccessStaff(actor, target.organization_id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    target.status = status;
    await target.save();
    return res.json({ message: `Staff ${status}`, staff: serializeStaff(target) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update staff status', error: error.message });
  }
});

router.delete('/:staffId', auth, permit('admin', 'super_admin'), async (req, res) => {
  try {
    const actor = await resolveActor(req);

    if (!isMongoReady()) {
      const target = await demoStore.findUserById(req.params.staffId);
      if (!target || target.role !== 'staff') {
        return res.status(404).json({ message: 'Staff member not found' });
      }
      if (!canAccessStaff(actor, target.organization_id)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      await demoStore.deleteUser(req.params.staffId);
      return res.json({ message: 'Staff deleted' });
    }

    const target = await User.findById(req.params.staffId);
    if (!target || target.role !== 'staff') {
      return res.status(404).json({ message: 'Staff member not found' });
    }
    if (!canAccessStaff(actor, target.organization_id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    await User.deleteOne({ _id: target._id });
    return res.json({ message: 'Staff deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete staff', error: error.message });
  }
});

module.exports = router;
