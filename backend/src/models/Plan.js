const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, default: 0 },
    billing_cycle: { type: String, enum: ['monthly', 'yearly', 'custom'], default: 'monthly' },
    max_users: { type: Number, default: 1 },
    features: [{ type: String }],
    is_active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Plan', planSchema);