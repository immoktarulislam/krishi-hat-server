import * as service from './payment.service.js';
import { constructStripeEvent } from '../../lib/stripe.js';
import { asyncHandler } from '../../lib/http.js';

export const myPayments = asyncHandler(async (req, res) => {
  res.json(await service.myPayments(req.dbUser.email));
});

export const stripeVerify = asyncHandler(async (req, res) => {
  const order = await service.verifyCheckoutSession(req.query.session_id, req.dbUser);
  res.json(order);
});

export const stripeCancel = asyncHandler(async (req, res) => {
  const order = await service.markCheckoutAbandoned(
    req.body.session_id || req.query.session_id,
    req.dbUser,
    req.body.status === 'FAILED' ? 'FAILED' : 'CANCELLED'
  );
  res.json(order);
});

export const stripeWebhook = async (req, res) => {
  let event;
  try {
    const signature = req.headers['stripe-signature'];
    event = constructStripeEvent(req.body, signature);
  } catch (err) {
    console.error('Stripe webhook signature error:', err.message);
    return res.status(400).json({ message: `Webhook error: ${err.message}` });
  }

  try {
    const session = event.data.object;
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      await service.finalizeStripePayment(session);
    } else if (['checkout.session.async_payment_failed', 'checkout.session.expired'].includes(event.type)) {
      await service.expireCheckoutSession(session);
    }
    res.json({ received: true });
  } catch (err) {
    console.error('Stripe webhook processing error:', err.message);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
};
