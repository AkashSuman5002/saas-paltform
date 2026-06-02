const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    company_name: { type: String, required: true, trim: true },
    owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    plan_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', default: null },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);