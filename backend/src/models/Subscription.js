const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    organization_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    plan_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
    start_date: { type: Date, default: Date.now },
    end_date: { type: Date, required: true },
    status: { type: String, enum: ['active', 'past_due', 'canceled', 'pending'], default: 'pending' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Subscription', subscriptionSchema);