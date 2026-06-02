require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const { connectDB } = require('../src/config/db');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Plan = require('../src/models/Plan');
const { defaultPlans } = require('../src/data/plansCatalog');
const User = require('../src/models/User');
const Organization = require('../src/models/Organization');
const Subscription = require('../src/models/Subscription');
const Purchase = require('../src/models/Purchase');

async function main() {
  if (!process.env.MONGODB_URI) {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/saas_starter';
  }
  console.log('Connecting to', process.env.MONGODB_URI);
  await connectDB();

  try {
    for (const planData of defaultPlans) {
      await Plan.findOneAndUpdate({ name: planData.name }, { ...planData, is_active: true }, { upsert: true });
    }
    console.log(`Upserted ${defaultPlans.length} plans`);

    let plan = await Plan.findOne({ name: 'Starter' });
    if (!plan) {
      plan = await Plan.findOne({ is_active: true });
    }
    console.log('Using plan for seed subscription:', plan?.name, plan?._id?.toString());

    // Create super admin
    const superEmail = 'superadmin@saas.local';
    let superAdmin = await User.findOne({ email: superEmail });
    if (!superAdmin) {
      const hashedSuper = await bcrypt.hash('SuperAdmin@123', 10);
      superAdmin = await User.create({
        name: 'Super Admin',
        email: superEmail,
        password: hashedSuper,
        role: 'super_admin'
      });
      console.log('Created super admin', superAdmin._id.toString());
    } else {
      console.log('Super admin exists', superAdmin._id.toString());
    }

    // Create admin user
    const adminEmail = 'admin@democo.local';
    let admin = await User.findOne({ email: adminEmail });
    if (!admin) {
      const hashed = await bcrypt.hash('Admin@123', 10);
      admin = await User.create({ name: 'Demo Admin', email: adminEmail, password: hashed, role: 'admin' });
      console.log('Created admin', admin._id.toString());
    } else {
      console.log('Admin exists', admin._id.toString());
    }

    // Create organization and link
    let org = await Organization.findOne({ owner_id: admin._id });
    if (!org) {
      org = await Organization.create({ company_name: 'DemoCo', owner_id: admin._id, plan_id: plan._id, status: 'active' });
      admin.organization_id = org._id;
      await admin.save();
      console.log('Created organization', org._id.toString());
    } else {
      console.log('Organization exists', org._id.toString());
    }

    // Create a normal user
    const userEmail = 'user@democo.local';
    let user = await User.findOne({ email: userEmail });
    if (!user) {
      const hashed = await bcrypt.hash('User@123', 10);
      user = await User.create({ name: 'Demo User', email: userEmail, password: hashed, role: 'user', organization_id: org._id });
      console.log('Created user', user._id.toString());
    } else {
      console.log('User exists', user._id.toString());
    }

    // Create subscription
    let subscription = await Subscription.findOne({ organization_id: org._id, plan_id: plan._id });
    if (!subscription) {
      const start = new Date();
      const end = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      subscription = await Subscription.create({ organization_id: org._id, plan_id: plan._id, start_date: start, end_date: end, status: 'active' });
      console.log('Created subscription', subscription._id.toString());
    } else {
      console.log('Subscription exists', subscription._id.toString());
    }

    // Create purchase
    let purchase = await Purchase.findOne({ subscription_id: subscription._id, user_id: user._id });
    if (!purchase) {
      purchase = await Purchase.create({ user_id: user._id, subscription_id: subscription._id, amount: plan.price, payment_method: 'manual', transaction_id: `txn_${Date.now()}`, status: 'paid' });
      console.log('Created purchase', purchase._id.toString());
    } else {
      console.log('Purchase exists', purchase._id.toString());
    }

    console.log('\nSeeding completed.');
    console.log('Super admin: superadmin@saas.local / SuperAdmin@123');
    console.log('Admin:       admin@democo.local / Admin@123');
    console.log('User:        user@democo.local / User@123');
  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

main();
