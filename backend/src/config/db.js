const mongoose = require('mongoose');

function isProductionMode() {
  return process.env.NODE_ENV === 'production';
}

function isDemoStoreAllowed() {
  return process.env.USE_DEMO_STORE === 'true';
}

function isMongoRequired() {
  if (process.env.REQUIRE_MONGODB === 'true') {
    return true;
  }
  if (process.env.REQUIRE_MONGODB === 'false') {
    return false;
  }
  return isProductionMode() || !isDemoStoreAllowed();
}

function validateMongoUri(uri) {
  const placeholders = [
    'xxxxx.mongodb.net',
    'USER:PASSWORD',
    '<username>',
    '<password>',
    '<db_username>',
    '<db_password>',
    '@cluster0.xxxxx'
  ];
  const hit = placeholders.find((p) => uri.includes(p));
  if (hit) {
    return (
      'MONGODB_URI still contains a placeholder (' +
      hit +
      '). In Atlas: Database → Connect → Drivers → copy the real mongodb+srv://… string, ' +
      'put your database password in the URI, and add /saas_starter before ?'
    );
  }
  return null;
}

async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    if (isMongoRequired()) {
      console.error(
        'MONGODB_URI is required. Copy .env.example to .env or set USE_DEMO_STORE=true for local JSON demo only.'
      );
      process.exit(1);
    }

    console.warn('MONGODB_URI is not set — using demo-store.json (local experiments only).');
    return null;
  }

  const uriError = validateMongoUri(uri);
  if (uriError) {
    console.error(uriError);
    if (isMongoRequired()) {
      process.exit(1);
    }
    return null;
  }

  try {
    await mongoose.connect(uri);
    console.log(`MongoDB connected (${mongoose.connection.name})`);

    try {
      const { syncDemoStoreToMongo, startDemoStoreWatcher } = require('../lib/syncDemoToMongo');
      await syncDemoStoreToMongo({ silent: true });
      startDemoStoreWatcher();
    } catch (syncError) {
      console.warn('Demo JSON → MongoDB sync skipped:', syncError.message);
    }

    return mongoose.connection;
  } catch (error) {
    if (isMongoRequired()) {
      console.error(`MongoDB connection failed: ${error.message}`);
      console.error('Fix MONGODB_URI or start MongoDB, then run: npm run seed');
      process.exit(1);
    }

    console.warn(`MongoDB connection failed: ${error.message}`);
    console.warn('Falling back to demo-store.json because USE_DEMO_STORE=true.');
    return null;
  }
}

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function getDatabaseMode() {
  return isMongoReady() ? 'mongodb' : 'demo-store';
}

module.exports = {
  connectDB,
  isMongoReady,
  getDatabaseMode,
  isDemoStoreAllowed,
  isMongoRequired
};
