const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['super_admin', 'admin', 'user', 'staff'],
      default: 'user'
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    permissions: { type: [String], default: [] },
    assigned_staff_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    organization_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', default: null }
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }

  // If DEV_PLAIN_PASSWORDS is set to 'true', skip hashing (development only)
  if (process.env.DEV_PLAIN_PASSWORDS === 'true') {
    return next();
  }

  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  // If stored password looks like a bcrypt hash, use bcrypt.compare.
  // Otherwise, fall back to plain-text comparison (development only).
  const stored = this.password || '';
  if (stored.startsWith('$2a$') || stored.startsWith('$2b$') || stored.startsWith('$2y$')) {
    return bcrypt.compare(candidatePassword, stored);
  }

  return Promise.resolve(candidatePassword === stored);
};

module.exports = mongoose.model('User', userSchema);
