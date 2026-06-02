const express = require('express');
const Plan = require('../models/Plan');
const { auth, permit } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const { defaultPlans, demoPlans } = require('../data/plansCatalog');

const router = express.Router();

async function ensureDefaultPlans() {
  for (const plan of defaultPlans) {
    await Plan.findOneAndUpdate(
      { name: plan.name },
      { ...plan, is_active: true },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  return Plan.find({ is_active: true }).sort({ price: 1 });
}

router.get('/', async (req, res) => {
  if (!isMongoReady()) {
    return res.json({ plans: demoPlans() });
  }

  try {
    const plans = await ensureDefaultPlans();
    return res.json({ plans });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load plans', error: error.message });
  }
});

router.post('/', auth, permit('super_admin'), async (req, res) => {
  try {
    const plan = await Plan.create(req.body);
    res.status(201).json({ plan });
  } catch (error) {
    res.status(400).json({ message: 'Unable to create plan', error: error.message });
  }
});

router.put('/:id', auth, permit('super_admin'), async (req, res) => {
  try {
    const plan = await Plan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ plan });
  } catch (error) {
    res.status(400).json({ message: 'Unable to update plan', error: error.message });
  }
});

module.exports = router;
