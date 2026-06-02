const mongoose = require('mongoose');

const ticketMessageSchema = new mongoose.Schema(
  {
    sender_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sender_role: { type: String, enum: ['user', 'staff', 'admin', 'super_admin'], required: true },
    body: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

const ticketSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true },
    status: { type: String, enum: ['pending', 'accepted', 'closed'], default: 'pending' },
    priority: { type: String, enum: ['low', 'normal', 'high'], default: 'normal' },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assigned_staff_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    organization_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null },
    messages: { type: [ticketMessageSchema], default: [] },
    accepted_at: { type: Date, default: null },
    closed_at: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ticket', ticketSchema);
