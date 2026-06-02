/**
 * One-shot import: demo-store.json → MongoDB (also runs automatically on server start).
 * Use --passwords to refresh passwords from the JSON file for existing users.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const { connectDB, isMongoReady } = require('../src/config/db');
const { syncDemoStoreToMongo } = require('../src/lib/syncDemoToMongo');

async function main() {
  if (!process.env.MONGODB_URI) {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/saas_starter';
  }

  await connectDB();
  if (!isMongoReady()) {
    console.error('MongoDB is not connected. Fix MONGODB_URI in .env first.');
    process.exit(1);
  }

  const syncPasswords = process.argv.includes('--passwords');
  const result = await syncDemoStoreToMongo({ silent: false, syncPasswords });

  console.log('\nDone.', result);
  console.log('Tip: new users in demo-store.json sync automatically when the backend runs.');

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
