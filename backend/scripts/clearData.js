require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');

async function clearDemoStore() {
  const demoPath = path.join(__dirname, '..', 'data', 'demo-store.json');
  const empty = { users: [], organizations: [] };
  await fs.mkdir(path.dirname(demoPath), { recursive: true });
  await fs.writeFile(demoPath, JSON.stringify(empty, null, 2), 'utf8');
  console.log('demo-store.json reset');
}

async function clearMongo() {
  const conn = await connectDB();
  if (!conn) {
    console.log('No MongoDB connection (MONGODB_URI not set) — skipping DB drop');
    return;
  }

  try {
    const dbName = mongoose.connection.name;
    await mongoose.connection.dropDatabase();
    console.log(`Dropped MongoDB database: ${dbName}`);
  } catch (err) {
    console.error('Failed to drop database:', err.message);
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  await clearDemoStore();
  await clearMongo();
  console.log('All data cleared.');
}

main().catch((err) => {
  console.error('Error during clear:', err);
  process.exit(1);
});
