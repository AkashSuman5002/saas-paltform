const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { auth } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const jwtSecret = process.env.JWT_SECRET || 'dev-secret';
const LOGIN_ROLES = ['super_admin', 'admin', 'staff', 'user'];

const router = express.Router();

function createToken(user) {
  return jwt.sign(
    { id: (user._id || user.id).toString(), role: user.role, organizationId: (user.organization_id || user.organizationId || null)?.toString() || null },
    jwtSecret,
    { expiresIn: '7d' }
  );
}

function serializeUser(user) {
  return {
    id: (user._id || user.id).toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    organization_id: user.organization_id || user.organizationId || null,
    status: user.status || 'active',
    permissions: user.permissions || []
  };
}

async function createDemoUser({ name, email, password, role, organizationId }) {
  const usePlain = process.env.DEV_PLAIN_PASSWORDS === 'true';
  const storedPassword = usePlain ? password : await bcrypt.hash(password, 10);
  return demoStore.createUser({
    name,
    email,
    password: storedPassword,
    role,
    organization_id: organizationId || null
  });
}

async function createDemoOrganizationForUser({ name, companyName, ownerId }) {
  return demoStore.createOrganization({
    company_name: companyName || `${name}'s Workspace`,
    owner_id: ownerId
  });
}

async function resolvePlatformOrganizationId(role, organizationId) {
  if (organizationId) {
    return organizationId;
  }
  if (role !== 'user') {
    return null;
  }

  if (!isMongoReady()) {
    return demoStore.findDefaultPlatformOrganizationId();
  }

  const admin = await User.findOne({ role: 'admin', organization_id: { $ne: null } }).sort({ createdAt: 1 });
  return admin?.organization_id || null;
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role = 'user', companyName, organizationId, useOwnWorkspace } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const trimmedName = String(name || '').trim();
    const wantsOwnWorkspace = useOwnWorkspace === true || organizationId === '__own__';
    const joinOrganizationId =
      organizationId && organizationId !== '__own__' ? String(organizationId).trim() : null;

    if (!trimmedName || !normalizedEmail || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    if (role === 'super_admin' || role === 'staff') {
      return res.status(403).json({
        message: 'This role cannot be created from registration.'
      });
    }

    if (!isMongoReady()) {
      const existingDemoUser = await demoStore.findUserByEmail(normalizedEmail);
      if (existingDemoUser) {
        return res.status(409).json({ message: 'Email already exists' });
      }

      if (role === 'user' && joinOrganizationId) {
        const existingOrganization = await demoStore.findOrganizationById(joinOrganizationId);
        if (!existingOrganization) {
          return res.status(400).json({ message: 'Selected admin company was not found' });
        }
      }

      if (role === 'user' && !joinOrganizationId && !wantsOwnWorkspace) {
        return res.status(400).json({
          message: 'Please select which admin you want to join, or choose your own workspace'
        });
      }

      let demoOrganizationId = joinOrganizationId || null;
      let user = await createDemoUser({
        name: trimmedName,
        email: normalizedEmail,
        password,
        role,
        organizationId: demoOrganizationId
      });

      if (role === 'admin') {
        const organization = await demoStore.createOrganization({
          company_name: companyName || `${trimmedName}'s Company`,
          owner_id: user.id
        });

        user = await demoStore.updateUser(user.id, { organization_id: organization.id });
        demoOrganizationId = organization.id;
      } else if (role === 'user' && !demoOrganizationId && wantsOwnWorkspace) {
        const organization = await createDemoOrganizationForUser({
          name: trimmedName,
          companyName,
          ownerId: user.id
        });

        user = await demoStore.updateUser(user.id, { organization_id: organization.id });
        demoOrganizationId = organization.id;
      }

      const token = createToken(user);
      return res.status(201).json({ token, user: serializeUser(user) });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'Email already exists' });
    }

    if (role === 'user' && joinOrganizationId) {
      const existingOrganization = await Organization.findById(joinOrganizationId);
      if (!existingOrganization) {
        return res.status(400).json({ message: 'Selected admin company was not found' });
      }
    }

    if (role === 'user' && !joinOrganizationId && !wantsOwnWorkspace) {
      return res.status(400).json({
        message: 'Please select which admin you want to join, or choose your own workspace'
      });
    }

    let finalRole = role;
    let finalOrganizationId = joinOrganizationId || null;

    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: finalRole,
      organization_id: finalOrganizationId
    });

    if (role === 'admin') {
      const organization = await Organization.create({
        company_name: companyName || `${trimmedName}'s Company`,
        owner_id: user._id
      });

      user.organization_id = organization._id;
      await user.save();
      finalOrganizationId = organization._id;
    } else if (role === 'user' && !finalOrganizationId && wantsOwnWorkspace) {
      const organization = await Organization.create({
        company_name: companyName || `${trimmedName}'s Workspace`,
        owner_id: user._id
      });

      user.organization_id = organization._id;
      await user.save();
      finalOrganizationId = organization._id;
    }

    const token = createToken(user);
    return res.status(201).json({ token, user: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Registration failed', error: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const requestedRole = String(role || '').trim();

    if (requestedRole && !LOGIN_ROLES.includes(requestedRole)) {
      return res.status(400).json({ message: 'Invalid account type selected' });
    }

    if (!isMongoReady()) {
      const user = await demoStore.findUserByEmail(normalizedEmail);
      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      if (requestedRole && user.role !== requestedRole) {
        return res.status(403).json({ message: 'Selected account type does not match this account' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      if (user.role === 'staff' && user.status === 'inactive') {
        return res.status(403).json({ message: 'Staff account is inactive' });
      }

      const token = createToken(user);
      return res.json({ token, user: serializeUser(user) });
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({ message: 'Selected account type does not match this account' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (user.role === 'staff' && user.status === 'inactive') {
      return res.status(403).json({ message: 'Staff account is inactive' });
    }

    const token = createToken(user);
    return res.json({ token, user: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Login failed', error: error.message });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    if (!isMongoReady()) {
      const user = await demoStore.findUserById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      return res.json({ user: serializeUser(user) });
    }

    const user = await User.findById(req.user.id).select('-password');
    return res.json({ user: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load profile', error: error.message });
  }
});

module.exports = router;
