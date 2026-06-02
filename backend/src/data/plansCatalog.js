const defaultPlans = [
  {
    name: 'Free',
    price: 0,
    billing_cycle: 'monthly',
    max_users: 1,
    features: ['Basic dashboard', '1 user', 'Community support']
  },
  {
    name: 'Basic',
    price: 299,
    billing_cycle: 'monthly',
    max_users: 3,
    features: ['Email support', '3 users', '5 GB storage', 'Basic reports']
  },
  {
    name: 'Starter',
    price: 499,
    billing_cycle: 'monthly',
    max_users: 5,
    features: ['Everything in Basic', '5 users', '20 GB storage', 'Billing tools']
  },
  {
    name: 'Growth',
    price: 799,
    billing_cycle: 'monthly',
    max_users: 10,
    features: ['Everything in Starter', '10 users', '50 GB storage', 'Team analytics']
  },
  {
    name: 'Pro',
    price: 999,
    billing_cycle: 'monthly',
    max_users: 20,
    features: ['Everything in Growth', '20 users', '100 GB storage', 'Priority support']
  },
  {
    name: 'Business',
    price: 1499,
    billing_cycle: 'monthly',
    max_users: 50,
    features: ['Everything in Pro', '50 users', '500 GB storage', 'Custom branding']
  },
  {
    name: 'Enterprise',
    price: 2999,
    billing_cycle: 'monthly',
    max_users: 9999,
    features: ['Unlimited users', 'Dedicated manager', 'SLA', 'Custom integrations']
  },
  {
    name: 'Extra Storage',
    price: 199,
    billing_cycle: 'monthly',
    max_users: 1,
    features: ['Add-on: +100 GB storage', 'Works with any plan', 'Instant activation']
  },
  {
    name: 'Priority Support',
    price: 149,
    billing_cycle: 'monthly',
    max_users: 1,
    features: ['Add-on: 24/7 chat support', 'Faster response', 'Works with any plan']
  },
  {
    name: 'API Access',
    price: 399,
    billing_cycle: 'monthly',
    max_users: 1,
    features: ['Add-on: REST API', 'Webhooks', 'Developer docs']
  }
];

function demoPlans() {
  return defaultPlans.map((plan, index) => ({
    ...plan,
    _id: `demo-plan-${index}`,
    is_active: true
  }));
}

function getDemoPlanById(planId) {
  return demoPlans().find((plan) => plan._id === planId) || null;
}

module.exports = { defaultPlans, demoPlans, getDemoPlanById };
