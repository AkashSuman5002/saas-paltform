const Subscription = require('../models/Subscription');
const Purchase = require('../models/Purchase');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

async function completePurchasePayment(purchaseId, { paymentMethod, transactionId, razorpayOrderId }) {
  if (!isMongoReady()) {
    const paid = await demoStore.completePurchasePayment(purchaseId, {
      paymentMethod,
      transactionId
    });
    if (paid && razorpayOrderId) {
      const store = await demoStore.findPurchaseById(purchaseId);
      if (store) {
        store.razorpay_order_id = razorpayOrderId;
      }
    }
    return paid;
  }

  const purchase = await Purchase.findById(purchaseId).populate({
    path: 'subscription_id',
    populate: { path: 'plan_id' }
  });

  if (!purchase) {
    return null;
  }

  purchase.status = 'paid';
  purchase.payment_method = paymentMethod;
  purchase.transaction_id = transactionId;
  if (razorpayOrderId) {
    purchase.razorpay_order_id = razorpayOrderId;
  }
  await purchase.save();

  const subscription = await Subscription.findById(purchase.subscription_id._id);
  if (subscription) {
    subscription.status = 'active';
    if (!subscription.end_date) {
      subscription.end_date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    }
    await subscription.save();
  }

  return { purchase, subscription };
}

module.exports = { completePurchasePayment };
