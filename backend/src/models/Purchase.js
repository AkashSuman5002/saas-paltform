const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subscription_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', required: true },
    amount: { type: Number, required: true },
    payment_method: { type: String, default: 'razorpay' },
    transaction_id: { type: String, required: true },
    razorpay_order_id: { type: String, default: null },
    status: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Purchase', purchaseSchema);