require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
if (!process.env.MONGODB_URI) {
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/saas_starter';
}
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB, isMongoReady } = require('../src/config/db');
const User = require('../src/models/User');
const demoStore = require('../src/lib/demoStore');

const name = process.env.SUPER_ADMIN_NAME || 'Super Admin';
const email = (process.env.SUPER_ADMIN_EMAIL || 'superadmin@saas.local').toLowerCase();
const password = process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@123';

async function createMongoSuperAdmin() {
  await connectDB();
  if (!isMongoReady()) {
    throw new Error('MongoDB is not connected. Set MONGODB_URI or use demo mode without Mongo.');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'super_admin') {
      existing.role = 'super_admin';
      existing.organization_id = null;
      await existing.save();
      console.log('Updated existing user to super_admin:', email);
    } else {
      console.log('Super admin already exists:', email);
    }
    return;
  }

  const hashed = await bcrypt.hash(password, 10);
  await User.create({
    name,
    email,
    password: hashed,
    role: 'super_admin',
    organization_id: null
  });
  console.log('Created super admin (MongoDB):', email);
}

async function createDemoSuperAdmin() {
  const result = await demoStore.createSuperAdmin({ name, email, password });
  console.log(result.message + ':', email);
}

async function main() {
  try {
    if (process.env.MONGODB_URI) {
      await createMongoSuperAdmin();
    } else {
      await createDemoSuperAdmin();
    }

    console.log('\nLogin credentials:');
    console.log('  Email:   ', email);
    console.log('  Password:', password);
    console.log('\nSign in at /login then open Super Admin / Platform dashboard.');
  } catch (error) {
    console.error('Failed:', error.message);
    process.exit(1);
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
    process.exit(0);
  }
}

main();
