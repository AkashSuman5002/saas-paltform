const fs = require('fs/promises');
const fsSync = require('fs');
const path = require('path');
const { isMongoReady } = require('../config/db');
const User = require('../models/User');
const Organization = require('../models/Organization');

const storePath = path.join(__dirname, '..', '..', 'data', 'demo-store.json');

let syncTimer = null;
let watcherStarted = false;

async function loadDemoStoreFromDisk() {
  try {
    const raw = (await fs.readFile(storePath, 'utf8')).trim();
    if (!raw) {
      return { users: [], organizations: [] };
    }
    const parsed = JSON.parse(raw);
    return {
      users: parsed.users || [],
      organizations: parsed.organizations || []
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { users: [], organizations: [] };
    }
    throw error;
  }
}

/**
 * Copy users/orgs from demo-store.json into MongoDB when Mongo is connected.
 * New emails are inserted; existing Mongo users get name/role/org updated (password optional).
 */
async function syncDemoStoreToMongo(options = {}) {
  const { silent = false, syncPasswords = false } = options;

  if (process.env.SYNC_DEMO_TO_MONGO === 'false') {
    return { skipped: true, reason: 'disabled' };
  }

  if (!isMongoReady()) {
    return { skipped: true, reason: 'mongo_not_ready' };
  }

  const store = await loadDemoStoreFromDisk();
  const userIdMap = new Map();
  let usersCreated = 0;
  let usersUpdated = 0;

  for (const demoUser of store.users) {
    const email = String(demoUser.email || '')
      .trim()
      .toLowerCase();
    if (!email || !demoUser.password) {
      continue;
    }

    const existing = await User.findOne({ email });
    if (!existing) {
      const doc = await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            name: demoUser.name,
            email,
            password: demoUser.password,
            role: demoUser.role || 'user',
            organization_id: null
          }
        },
        { upsert: true, new: true }
      );
      userIdMap.set(demoUser.id, doc._id);
      usersCreated += 1;
      if (!silent) {
        console.log('[sync] New user from demo JSON → MongoDB:', email);
      }
      continue;
    }

    userIdMap.set(demoUser.id, existing._id);
    const update = {
      name: demoUser.name,
      role: demoUser.role || existing.role
    };
    if (syncPasswords) {
      update.password = demoUser.password;
    }

    await User.updateOne({ _id: existing._id }, { $set: update });
    usersUpdated += 1;
  }

  const orgIdMap = new Map();
  let orgsCreated = 0;

  for (const demoOrg of store.organizations) {
    const ownerMongoId = userIdMap.get(demoOrg.owner_id);
    if (!ownerMongoId) {
      continue;
    }

    let org = await Organization.findOne({
      owner_id: ownerMongoId,
      company_name: demoOrg.company_name
    });

    if (!org) {
      org = await Organization.create({
        company_name: demoOrg.company_name,
        owner_id: ownerMongoId,
        status: demoOrg.status || 'active'
      });
      orgsCreated += 1;
      if (!silent) {
        console.log('[sync] New org from demo JSON → MongoDB:', demoOrg.company_name);
      }
    }

    orgIdMap.set(demoOrg.id, org._id);
  }

  for (const demoUser of store.users) {
    if (!demoUser.organization_id) {
      continue;
    }
    const mongoUserId = userIdMap.get(demoUser.id);
    const mongoOrgId = orgIdMap.get(demoUser.organization_id);
    if (mongoUserId && mongoOrgId) {
      await User.updateOne({ _id: mongoUserId }, { $set: { organization_id: mongoOrgId } });
    }
  }

  if (!silent && (usersCreated > 0 || orgsCreated > 0)) {
    console.log(`[sync] demo-store → MongoDB: +${usersCreated} users, +${orgsCreated} orgs`);
  }

  return { usersCreated, usersUpdated, orgsCreated };
}

function scheduleSyncDemoToMongo(options = {}) {
  if (process.env.SYNC_DEMO_TO_MONGO === 'false' || !isMongoReady()) {
    return;
  }

  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncDemoStoreToMongo({ silent: true, ...options }).catch((error) => {
      console.warn('[sync] demo-store → MongoDB failed:', error.message);
    });
  }, 600);
}

function startDemoStoreWatcher() {
  if (watcherStarted || process.env.SYNC_DEMO_TO_MONGO === 'false') {
    return;
  }

  if (!fsSync.existsSync(storePath)) {
    return;
  }

  watcherStarted = true;
  fsSync.watch(storePath, { persistent: false }, () => {
    scheduleSyncDemoToMongo();
  });

  if (!process.env.NODE_ENV || process.env.NODE_ENV === 'development') {
    console.log('[sync] Watching demo-store.json → MongoDB (auto-sync on file change)');
  }
}

module.exports = {
  syncDemoStoreToMongo,
  scheduleSyncDemoToMongo,
  startDemoStoreWatcher
};
