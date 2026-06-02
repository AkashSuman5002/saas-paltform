const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const storePath = path.join(__dirname, '..', '..', 'data', 'demo-store.json');

function emptyStore() {
  return { users: [], organizations: [], subscriptions: [], purchases: [], tickets: [] };
}

function normalizeStore(store) {
  return {
    users: store.users || [],
    organizations: store.organizations || [],
    subscriptions: store.subscriptions || [],
    purchases: store.purchases || [],
    tickets: store.tickets || []
  };
}

async function readStore() {
  try {
    const raw = (await fs.readFile(storePath, 'utf8')).trim();
    if (!raw) {
      const initialStore = emptyStore();
      await writeStore(initialStore);
      return initialStore;
    }

    return normalizeStore(JSON.parse(raw));
  } catch (error) {
    if (error.code === 'ENOENT') {
      const initialStore = emptyStore();
      await writeStore(initialStore);
      return initialStore;
    }

    // Corrupted or invalid JSON — reset so auth/register can work again
    const initialStore = emptyStore();
    await writeStore(initialStore);
    return initialStore;
  }
}

async function writeStore(store) {
  await fs.mkdir(path.dirname(storePath), { recursive: true });
  await fs.writeFile(storePath, JSON.stringify(store, null, 2), 'utf8');
  try {
    const { scheduleSyncDemoToMongo } = require('./syncDemoToMongo');
    scheduleSyncDemoToMongo();
  } catch {
    // Mongo sync is optional when the module is unavailable during tests
  }
}

async function findUserByEmail(email) {
  const store = await readStore();
  return store.users.find((user) => user.email === email.toLowerCase()) || null;
}

async function findUserById(id) {
  const store = await readStore();
  return store.users.find((user) => user.id === id) || null;
}

async function createUser(userData) {
  const store = await readStore();
  const user = {
    id: randomUUID(),
    ...userData,
    email: userData.email.toLowerCase(),
    created_at: new Date().toISOString()
  };

  store.users.push(user);
  await writeStore(store);
  return user;
}

async function updateUser(id, updates) {
  const store = await readStore();
  const index = store.users.findIndex((user) => user.id === id);
  if (index === -1) {
    return null;
  }

  store.users[index] = { ...store.users[index], ...updates };
  await writeStore(store);
  return store.users[index];
}

async function findOrganizationById(id) {
  const store = await readStore();
  return store.organizations.find((organization) => organization.id === id) || null;
}

async function createOrganization(organizationData) {
  const store = await readStore();
  const organization = {
    id: randomUUID(),
    ...organizationData,
    status: organizationData.status || 'active',
    created_at: new Date().toISOString()
  };

  store.organizations.push(organization);
  await writeStore(store);
  return organization;
}

async function createSubscription(subscriptionData) {
  const store = await readStore();
  const subscription = {
    id: randomUUID(),
    ...subscriptionData,
    created_at: new Date().toISOString()
  };

  store.subscriptions.push(subscription);
  await writeStore(store);
  return subscription;
}

async function findActiveSubscription(organizationId) {
  const store = await readStore();
  return (
    store.subscriptions.find(
      (subscription) => subscription.organization_id === organizationId && subscription.status === 'active'
    ) || null
  );
}

async function createPurchase(purchaseData) {
  const store = await readStore();
  const purchase = {
    id: randomUUID(),
    ...purchaseData,
    created_at: new Date().toISOString()
  };

  store.purchases.push(purchase);
  await writeStore(store);
  return purchase;
}

async function listPurchasesForUser(userId, role) {
  if (role === 'admin') {
    return listPurchasesForAdmin(userId);
  }

  const store = await readStore();
  let purchases = store.purchases;
  if (role === 'user') {
    purchases = purchases.filter((purchase) => purchase.user_id === userId);
  }

  return purchases
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((purchase) => enrichDemoPurchase(purchase, store));
}

async function findPurchaseById(purchaseId) {
  const store = await readStore();
  const purchase = store.purchases.find((item) => item.id === purchaseId);
  if (!purchase) {
    return null;
  }

  const subscription = store.subscriptions.find((item) => item.id === purchase.subscription_id);
  return {
    ...purchase,
    _id: purchase.id,
    subscription_id: subscription
      ? {
          ...subscription,
          _id: subscription.id,
          plan_id: {
            _id: subscription.plan_id,
            name: subscription.plan_name,
            price: subscription.plan_price
          }
        }
      : null
  };
}

async function completePurchasePayment(purchaseId, { paymentMethod, transactionId }) {
  const store = await readStore();
  const purchaseIndex = store.purchases.findIndex((purchase) => purchase.id === purchaseId);
  if (purchaseIndex === -1) {
    return null;
  }

  store.purchases[purchaseIndex].status = 'paid';
  store.purchases[purchaseIndex].payment_method = paymentMethod;
  if (transactionId) {
    store.purchases[purchaseIndex].transaction_id = transactionId;
  }

  const subscriptionIndex = store.subscriptions.findIndex(
    (subscription) => subscription.id === store.purchases[purchaseIndex].subscription_id
  );
  if (subscriptionIndex !== -1) {
    store.subscriptions[subscriptionIndex].status = 'active';
    store.purchases[purchaseIndex].subscription = store.subscriptions[subscriptionIndex];
  }

  await writeStore(store);
  return store.purchases[purchaseIndex];
}

async function activatePurchase(purchaseId) {
  const store = await readStore();
  const purchaseIndex = store.purchases.findIndex((purchase) => purchase.id === purchaseId);
  if (purchaseIndex === -1) {
    return null;
  }

  store.purchases[purchaseIndex].status = 'paid';

  const subscriptionIndex = store.subscriptions.findIndex(
    (subscription) => subscription.id === store.purchases[purchaseIndex].subscription_id
  );
  if (subscriptionIndex !== -1) {
    store.subscriptions[subscriptionIndex].status = 'active';
    store.purchases[purchaseIndex].subscription = store.subscriptions[subscriptionIndex];
  }

  await writeStore(store);
  return store.purchases[purchaseIndex];
}

function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function serializeDemoUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization_id: user.organization_id,
    assigned_staff_id: user.assigned_staff_id || null,
    created_at: user.created_at
  };
}

async function serializeUserWithStaff(user) {
  if (!user) return null;
  const store = await readStore();
  const assignedStaff = user.assigned_staff_id
    ? store.users.find((item) => item.id === user.assigned_staff_id && item.role === 'staff')
    : null;

  return {
    ...serializeDemoUser(user),
    assigned_staff: assignedStaff
      ? {
          id: assignedStaff.id,
          name: assignedStaff.name,
          email: assignedStaff.email
        }
      : null
  };
}

function enrichDemoPurchase(purchase, store) {
  const buyer = store.users.find((user) => user.id === purchase.user_id);
  const subscription = store.subscriptions.find((item) => item.id === purchase.subscription_id);
  return {
    ...purchase,
    _id: purchase.id,
    createdAt: purchase.created_at,
    user_id: buyer ? { name: buyer.name, email: buyer.email } : null,
    subscription_id: subscription
      ? {
          plan_id: {
            name: subscription.plan_name,
            price: subscription.plan_price
          }
        }
      : null
  };
}

async function findDefaultPlatformOrganizationId() {
  const store = await readStore();
  const adminUser = store.users.find((user) => user.role === 'admin' && user.organization_id);
  return adminUser?.organization_id || null;
}

async function listAllUsers() {
  const store = await readStore();
  const users = await Promise.all(
    store.users
    .filter((user) => user.role !== 'staff')
    .map((user) => serializeUserWithStaff(user))
  );
  return users.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

function filterUsersForAdmin(store, organizationId) {
  if (!organizationId) {
    return [];
  }
  return store.users.filter(
    (user) =>
      user.organization_id === organizationId &&
      (user.role === 'admin' || user.role === 'user')
  );
}

function getOrgSubscriptionIds(store, organizationId) {
  return store.subscriptions
    .filter((subscription) => subscription.organization_id === organizationId)
    .map((subscription) => subscription.id);
}

async function listOrganizationUsers(organizationId) {
  const store = await readStore();
  const users = await Promise.all(
    filterUsersForAdmin(store, organizationId).map((user) => serializeUserWithStaff(user))
  );
  return users.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function listAssignedUsers(staffId) {
  const store = await readStore();
  const users = await Promise.all(
    store.users
      .filter((user) => user.role === 'user' && user.assigned_staff_id === staffId)
      .map((user) => serializeUserWithStaff(user))
  );
  return users.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function listPurchasesForCustomer(userId) {
  const store = await readStore();
  return store.purchases
    .filter((purchase) => purchase.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((purchase) => enrichDemoPurchase(purchase, store));
}

async function listPurchasesForAdmin(adminUserId) {
  const store = await readStore();
  const admin = store.users.find((user) => user.id === adminUserId);
  if (!admin?.organization_id) {
    return [];
  }

  const orgSubscriptionIds = getOrgSubscriptionIds(store, admin.organization_id);
  return store.purchases
    .filter((purchase) => orgSubscriptionIds.includes(purchase.subscription_id))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((purchase) => enrichDemoPurchase(purchase, store));
}

async function listJoinableOrganizations() {
  const store = await readStore();
  return store.organizations
    .map((org) => {
      const admin = store.users.find(
        (user) => user.role === 'admin' && user.organization_id === org.id
      );
      if (!admin) {
        return null;
      }
      return {
        organizationId: org.id,
        companyName: org.company_name,
        adminName: admin.name,
        adminEmail: admin.email
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.companyName.localeCompare(b.companyName));
}

async function listAllOrganizations() {
  const store = await readStore();
  return store.organizations
    .map((org) => {
      const owner = store.users.find((user) => user.id === org.owner_id);
      const memberCount = store.users.filter((user) => user.organization_id === org.id).length;
      return {
        id: org.id,
        company_name: org.company_name,
        status: org.status,
        owner: owner ? { name: owner.name, email: owner.email } : null,
        memberCount,
        created_at: org.created_at
      };
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function createSuperAdmin({ name, email, password }) {
  const existing = await findUserByEmail(email);
  if (existing) {
    return { created: false, user: existing, message: 'Email already exists' };
  }

  const bcrypt = require('bcryptjs');
  const hashed = await bcrypt.hash(password, 10);
  const user = await createUser({
    name,
    email,
    password: hashed,
    role: 'super_admin',
    organization_id: null
  });

  return { created: true, user, message: 'Super admin created' };
}

async function getSuperAdminOverview() {
  const store = await readStore();
  const monthStart = startOfMonth();

  const users = store.users
    .filter((user) => user.role !== 'staff')
    .map(serializeDemoUser);
  const organizations = await listAllOrganizations();
  const paidPurchases = store.purchases.filter((purchase) => purchase.status === 'paid');
  const monthlyRevenue = paidPurchases
    .filter((purchase) => new Date(purchase.created_at) >= monthStart)
    .reduce((sum, purchase) => sum + (purchase.amount || 0), 0);

  const activeSubscriptions = store.subscriptions.filter((subscription) => subscription.status === 'active');

  const recentPurchases = store.purchases
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 20)
    .map((purchase) => enrichDemoPurchase(purchase, store));

  const recentUsers = users.slice(0, 15);

  return {
    stats: {
      totalUsers: users.length,
      totalOrganizations: organizations.length,
      activePlans: new Set(store.subscriptions.map((s) => s.plan_id)).size,
      monthlyRevenue,
      paidOrders: paidPurchases.length,
      activeSubscriptions: activeSubscriptions.length
    },
    users,
    organizations,
    recentUsers,
    recentPurchases
  };
}

async function getAdminOverview(adminUserId) {
  const store = await readStore();
  const admin = store.users.find((user) => user.id === adminUserId);
  const organizationId = admin?.organization_id;

  const orgUsers = filterUsersForAdmin(store, organizationId);
  const orgSubscriptionIds = getOrgSubscriptionIds(store, organizationId);
  const monthStart = startOfMonth();

  const orgPurchases = store.purchases.filter((purchase) =>
    orgSubscriptionIds.includes(purchase.subscription_id)
  );
  const paidPurchases = orgPurchases.filter((purchase) => purchase.status === 'paid');

  const monthlyRevenue = paidPurchases
    .filter((purchase) => new Date(purchase.created_at) >= monthStart)
    .reduce((sum, purchase) => sum + (purchase.amount || 0), 0);

  const serializedUsers = orgUsers
    .map(serializeDemoUser)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const recentUsers = serializedUsers.slice(0, 10);
  const recentPurchases = orgPurchases
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 15)
    .map((purchase) => enrichDemoPurchase(purchase, store));

  return {
    stats: {
      activeUsers: orgUsers.length,
      monthlyRevenue,
      paidOrders: paidPurchases.length
    },
    users: serializedUsers,
    recentUsers,
    recentPurchases
  };
}

async function getUserOverview(userId) {
  const store = await readStore();
  const currentUser = store.users.find((user) => user.id === userId);
  if (!currentUser) {
    return null;
  }

  const userPurchases = store.purchases
    .filter((purchase) => purchase.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((purchase) => enrichDemoPurchase(purchase, store));

  const activeSubscription = currentUser.organization_id
    ? store.subscriptions.find(
        (subscription) =>
          subscription.organization_id === currentUser.organization_id &&
          subscription.status === 'active'
      )
    : null;

  return {
    profile: serializeDemoUser(currentUser),
    currentPlan: activeSubscription?.plan_name || 'None',
    purchases: userPurchases
  };
}

async function getDashboardStats(userId, role) {
  const store = await readStore();
  const currentUser = store.users.find((user) => user.id === userId);

  const scopeToOrg = role !== 'super_admin';
  const organizationId = scopeToOrg ? currentUser?.organization_id : null;

  let users = store.users.filter((user) => user.role !== 'staff');
  if (organizationId) {
    users = users.filter((user) => user.organization_id === organizationId);
  }

  const orgSubscriptionIds = organizationId
    ? store.subscriptions
        .filter((subscription) => subscription.organization_id === organizationId)
        .map((subscription) => subscription.id)
    : store.subscriptions.map((subscription) => subscription.id);

  const monthStart = startOfMonth();
  const paidPurchases = store.purchases.filter(
    (purchase) =>
      purchase.status === 'paid' && orgSubscriptionIds.includes(purchase.subscription_id)
  );

  const monthlyRevenue = paidPurchases
    .filter((purchase) => new Date(purchase.created_at) >= monthStart)
    .reduce((sum, purchase) => sum + (purchase.amount || 0), 0);

  const activeSubscription = organizationId
    ? store.subscriptions.find(
        (subscription) =>
          subscription.organization_id === organizationId && subscription.status === 'active'
      )
    : store.subscriptions.find((subscription) => subscription.status === 'active');

  return {
    activeUsers: users.length,
    currentPlan: activeSubscription?.plan_name || 'None',
    monthlyRevenue,
    paidOrders: paidPurchases.length
  };
}

async function listStaff({ organizationId, search = '', status = 'all', permission } = {}) {
  const store = await readStore();
  const searchTerm = String(search || '').trim().toLowerCase();

  return store.users
    .filter((user) => user.role === 'staff')
    .filter((user) => (organizationId ? user.organization_id === organizationId : true))
    .filter((user) => (status === 'all' ? true : (user.status || 'active') === status))
    .filter((user) =>
      permission
        ? Array.isArray(user.permissions) && user.permissions.includes(permission)
        : true
    )
    .filter((user) => {
      if (!searchTerm) return true;
      return (
        String(user.name || '').toLowerCase().includes(searchTerm) ||
        String(user.email || '').toLowerCase().includes(searchTerm)
      );
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((user) => ({
      id: user.id,
      full_name: user.name,
      email: user.email,
      role: 'staff',
      organization_id: user.organization_id,
      created_at: user.created_at,
      status: user.status || 'active',
      permissions: Array.isArray(user.permissions) ? user.permissions : []
    }));
}

function canDemoAccessTicket(actor, ticket) {
  if (!actor || !ticket) return false;
  if (actor.role === 'staff') {
    return (
      Array.isArray(actor.permissions) &&
      actor.permissions.includes('tickets.view') &&
      actor.organization_id === ticket.organization_id &&
      ticket.assigned_staff_id === actor.id
    );
  }
  return actor.role === 'user' && ticket.user_id === actor.id;
}

function canDemoReplyTicket(actor, ticket) {
  if (!canDemoAccessTicket(actor, ticket) || ticket.status === 'closed') return false;
  if (actor.role === 'user') return true;
  return Array.isArray(actor.permissions) && actor.permissions.includes('tickets.reply');
}

function canDemoCloseTicket(actor, ticket) {
  if (!canDemoAccessTicket(actor, ticket)) return false;
  if (actor.role === 'user') return ticket.user_id === actor.id;
  return Array.isArray(actor.permissions) && actor.permissions.includes('tickets.close');
}

function serializeDemoTicket(ticket, store, includeMessages = false) {
  const owner = store.users.find((user) => user.id === ticket.user_id);
  const staff = ticket.assigned_staff_id
    ? store.users.find((user) => user.id === ticket.assigned_staff_id)
    : null;
  const serializeMessage = (message) => {
    const sender = store.users.find((user) => user.id === message.sender_id);
    return {
      ...message,
      sender_name: sender?.name || 'Unknown'
    };
  };

  const result = {
    ...ticket,
    user: owner ? { id: owner.id, name: owner.name, email: owner.email } : null,
    assigned_staff: staff ? { id: staff.id, name: staff.name, email: staff.email } : null,
    last_message: ticket.messages?.length ? serializeMessage(ticket.messages[ticket.messages.length - 1]) : null
  };
  if (includeMessages) result.messages = (ticket.messages || []).map(serializeMessage);
  else delete result.messages;
  return result;
}

async function listTicketsForActor(actor) {
  const store = await readStore();
  return store.tickets
    .filter((ticket) => canDemoAccessTicket(actor, ticket))
    .sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at))
    .map((ticket) => serializeDemoTicket(ticket, store));
}

async function createTicket({ subject, body, priority, user }) {
  const store = await readStore();
  const now = new Date().toISOString();
  const ticket = {
    id: randomUUID(),
    subject,
    status: 'open',
    priority,
    user_id: user.id,
    assigned_staff_id: user.assigned_staff_id || null,
    organization_id: user.organization_id || null,
    messages: [
      {
        id: randomUUID(),
        sender_id: user.id,
        sender_role: user.role,
        body,
        created_at: now
      }
    ],
    created_at: now,
    updated_at: now,
    closed_at: null
  };
  store.tickets.push(ticket);
  await writeStore(store);
  return serializeDemoTicket(ticket, store, true);
}

async function getTicketForActor(ticketId, actor) {
  const store = await readStore();
  const ticket = store.tickets.find((item) => item.id === ticketId);
  if (!ticket || !canDemoAccessTicket(actor, ticket)) return null;
  return serializeDemoTicket(ticket, store, true);
}

async function addTicketMessage(ticketId, actor, body) {
  const store = await readStore();
  const index = store.tickets.findIndex((item) => item.id === ticketId);
  if (index === -1 || !canDemoReplyTicket(actor, store.tickets[index])) return null;
  store.tickets[index].messages.push({
    id: randomUUID(),
    sender_id: actor.id,
    sender_role: actor.role,
    body,
    created_at: new Date().toISOString()
  });
  store.tickets[index].updated_at = new Date().toISOString();
  await writeStore(store);
  return serializeDemoTicket(store.tickets[index], store, true);
}

async function updateTicketStatus(ticketId, actor, status) {
  const store = await readStore();
  const index = store.tickets.findIndex((item) => item.id === ticketId);
  if (index === -1 || !canDemoCloseTicket(actor, store.tickets[index])) return null;
  store.tickets[index].status = status;
  store.tickets[index].closed_at = status === 'closed' ? new Date().toISOString() : null;
  store.tickets[index].updated_at = new Date().toISOString();
  await writeStore(store);
  return serializeDemoTicket(store.tickets[index], store, true);
}

async function deleteUser(id) {
  const store = await readStore();
  const index = store.users.findIndex((user) => user.id === id);
  if (index === -1) {
    return false;
  }
  store.users.splice(index, 1);
  await writeStore(store);
  return true;
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  updateUser,
  findOrganizationById,
  createOrganization,
  createSubscription,
  findActiveSubscription,
  createPurchase,
  listPurchasesForUser,
  findPurchaseById,
  completePurchasePayment,
  activatePurchase,
  getDashboardStats,
  listOrganizationUsers,
  listAssignedUsers,
  listPurchasesForCustomer,
  serializeUserWithStaff,
  listPurchasesForAdmin,
  listAllUsers,
  findDefaultPlatformOrganizationId,
  listAllOrganizations,
  listJoinableOrganizations,
  listStaff,
  listTicketsForActor,
  createTicket,
  getTicketForActor,
  addTicketMessage,
  updateTicketStatus,
  deleteUser,
  createSuperAdmin,
  getAdminOverview,
  getSuperAdminOverview,
  getUserOverview
};
