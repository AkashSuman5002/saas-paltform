export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function buildCheckoutConfig(internationalCards) {
  if (!internationalCards) {
    return {
      display: {
        blocks: {
          upi: {
            name: 'UPI',
            instruments: [{ method: 'upi' }]
          },
          netbanking: {
            name: 'Net Banking',
            instruments: [{ method: 'netbanking' }]
          },
          wallet: {
            name: 'Wallets',
            instruments: [{ method: 'wallet' }]
          }
        },
        sequence: ['upi', 'netbanking', 'wallet'],
        preferences: {
          show_default_blocks: false
        }
      }
    };
  }

  return {
    display: {
      blocks: {
        cards: {
          name: 'Credit / Debit Card (India & International)',
          instruments: [{ method: 'card' }]
        },
        upi: {
          name: 'UPI',
          instruments: [{ method: 'upi' }]
        },
        netbanking: {
          name: 'Net Banking',
          instruments: [{ method: 'netbanking' }]
        },
        wallet: {
          name: 'Wallets',
          instruments: [{ method: 'wallet' }]
        }
      },
      sequence: ['cards', 'upi', 'netbanking', 'wallet'],
      preferences: {
        show_default_blocks: true
      }
    }
  };
}

export function openRazorpayCheckout({
  order,
  keyId,
  prefill,
  internationalCards = true,
  onSuccess,
  onDismiss
}) {
  const options = {
    key: keyId,
    amount: order.amount,
    currency: order.currency || 'INR',
    name: 'SaaS Starter',
    description: internationalCards
      ? 'Plan subscription'
      : 'Plan subscription',
    order_id: order.orderId,
    prefill: {
      name: prefill?.name || '',
      email: prefill?.email || ''
    },
    theme: { color: '#0d9488' },
    method: {
      card: internationalCards,
      upi: true,
      netbanking: true,
      wallet: true,
      emi: false,
      paylater: false
    },
    handler(response) {
      onSuccess(response);
    },
    modal: {
      ondismiss: onDismiss
    }
  };

  const config = buildCheckoutConfig(internationalCards);
  if (config) {
    options.config = config;
  }

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', (response) => {
    onDismiss(response?.error?.description || 'Payment failed');
  });
  rzp.open();
}
