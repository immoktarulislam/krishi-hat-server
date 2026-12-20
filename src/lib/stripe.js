import Stripe from 'stripe';
import { HttpError } from './http.js';

let stripeClient;

export const getStripe = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || key.includes('your_stripe')) {
    throw new HttpError(503, 'Stripe is not configured. Add STRIPE_SECRET_KEY to the server .env file.');
  }
  if (!stripeClient) stripeClient = new Stripe(key);
  return stripeClient;
};

export const stripeCurrency = () => (process.env.STRIPE_CURRENCY || 'bdt').toLowerCase();

export const createCheckoutSession = async ({ order }) => {
  const stripe = getStripe();
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const currency = stripeCurrency();

  const lineItems = [
    {
      quantity: order.quantityKg,
      price_data: {
        currency,
        unit_amount: Math.round(Number(order.pricePerKg) * 100),
        product_data: {
          name: order.batchTitle,
          description: `${order.cropName} · ${order.farmName}`,
        },
      },
    },
  ];

  if (Number(order.deliveryCharge) > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency,
        unit_amount: Math.round(Number(order.deliveryCharge) * 100),
        product_data: { name: 'Delivery charge' },
      },
    });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: order.buyerEmail,
    client_reference_id: String(order._id),
    line_items: lineItems,
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&tranId=${order.tranId}`,
    cancel_url: `${clientUrl}/payment/cancel?session_id={CHECKOUT_SESSION_ID}&tranId=${order.tranId}`,
    metadata: {
      orderId: String(order._id),
      batchId: String(order.batchId),
      tranId: order.tranId,
      buyerEmail: order.buyerEmail,
    },
    payment_intent_data: {
      metadata: {
        orderId: String(order._id),
        tranId: order.tranId,
      },
    },
  });

  if (!session.url) throw new Error('Stripe did not return a checkout URL');
  return { url: session.url, sessionId: session.id };
};

export const retrieveCheckoutSession = async (sessionId) => {
  const stripe = getStripe();
  return stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent'] });
};

export const constructStripeEvent = (rawBody, signature) => {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || secret.includes('your_webhook')) {
    throw new HttpError(503, 'STRIPE_WEBHOOK_SECRET is not configured');
  }
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
};
