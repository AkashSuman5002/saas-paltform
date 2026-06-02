# Razorpay payments (India)

## 1. Create Razorpay account

1. Sign up at [https://razorpay.com](https://razorpay.com)
2. Complete KYC for **live** payments (test mode works without KYC)

## 2. Get API keys

1. Open [Razorpay Dashboard → API Keys](https://dashboard.razorpay.com/app/keys)
2. Generate **Test** keys for development
3. Add to project root `.env`:

```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=your_secret_here
```

Restart the backend. You should see: `Payments: Razorpay (live)`.

## 3. Test a payment

1. `npm run dev`
2. Log in as a **user** (only users can buy plans)
3. **Plans** → **Buy now** → **Pay with Razorpay**

### Test cards (test mode)

| Detail | Value |
|--------|--------|
| Card | `4111 1111 1111 1111` |
| Expiry | any future MM/YY |
| CVV | any 3 digits |

UPI test: `success@razorpay` in test mode.

### International cards

1. In `.env` (default on):

```env
RAZORPAY_INTERNATIONAL_CARDS=true
```

2. In Razorpay Dashboard → **Account & Settings** → **Payment methods** → enable **International payments** / **International cards**.

3. Customers can pay with foreign Visa, Mastercard, or Amex; amount is still in **INR (₹)**.

4. To disable in code only: `RAZORPAY_INTERNATIONAL_CARDS=false`

## 4. Production

1. Switch to **Live** API keys in `.env`
2. Set `NODE_ENV=production`
3. Use HTTPS for your frontend (Razorpay requires it in production)

## API flow

1. `POST /api/subscriptions/checkout` — creates pending purchase
2. `POST /api/payments/razorpay/order/:purchaseId` — creates Razorpay order
3. User pays in Razorpay Checkout popup
4. `POST /api/payments/razorpay/verify/:purchaseId` — verifies signature, marks paid

## Without Razorpay keys

Checkout falls back to the **demo** payment form (no real charges).
