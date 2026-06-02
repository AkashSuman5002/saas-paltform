const express = require('express');
const Organization = require('../models/Organization');
const User = require('../models/User');
const { auth, permit } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const router = express.Router();

router.get('/join-options', async (_req, res) => {
  try {
    if (!isMongoReady()) {
      const options = await demoStore.listJoinableOrganizations();
      return res.json({ options });
    }

    const admins = await User.find({ role: 'admin', organization_id: { $ne: null } })
      .select('name email organization_id')
      .populate('organization_id', 'company_name');

    const options = admins
      .filter((admin) => admin.organization_id)
      .map((admin) => ({
        organizationId: admin.organization_id._id.toString(),
        companyName: admin.organization_id.company_name,
        adminName: admin.name,
        adminEmail: admin.email
      }));

    const unique = [];
    const seen = new Set();
    for (const option of options) {
      if (!seen.has(option.organizationId)) {
        seen.add(option.organizationId);
        unique.push(option);
      }
    }

    unique.sort((a, b) => a.companyName.localeCompare(b.companyName));
    return res.json({ options: unique });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load join options', error: error.message });
  }
});

router.get('/', auth, permit('super_admin'), async (_req, res) => {
  try {
    if (!isMongoReady()) {
      const organizations = await demoStore.listAllOrganizations();
      return res.json({ organizations });
    }

    const organizations = await Organization.find()
      .populate('owner_id', 'name email')
      .populate('plan_id')
      .sort({ createdAt: -1 });

    return res.json({ organizations });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load organizations', error: error.message });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('organization_id');
    if (!user || !user.organization_id) {
      return res.json({ organization: null });
    }

    const organization = await Organization.findById(user.organization_id).populate('owner_id').populate('plan_id');
    return res.json({ organization });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load organization', error: error.message });
  }
});

module.exports = router;