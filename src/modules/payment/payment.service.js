import { Payment } from './payment.model.js';
import { Order } from '../order/order.model.js';
import { Batch } from '../batch/batch.model.js';
import { retrieveCheckoutSession, stripeCurrency } from '../../lib/stripe.js';
import { HttpError } from '../../lib/http.js';

const paymentIntentId = (session) =>
  typeof session.payment_intent === 'object' && session.payment_intent
    ? session.payment_intent.id
    : session.payment_intent || '';

const methodOf = (session) => {
  const types = session.payment_method_types;
  if (Array.isArray(types) && types.length) return types.join(', ');
  return 'Stripe Checkout';
};

const savePayment = async (order, data) => {
  const existing = await Payment.findOne({ tranId: order.tranId, status: data.status });
  if (existing) {
    if (data.sessionId && !existing.sessionId) {
      existing.sessionId = data.sessionId;
      await existing.save();
    }
    return existing;
  }
  return Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId: data.valId || data.sessionId || '',
    sessionId: data.sessionId || '',
    provider: 'stripe',
    amount: order.totalAmount,
    currency: 'BDT',
    status: data.status,
    cardType: data.cardType || 'Stripe Checkout',
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });
};

const findOrderForSession = async (session) => {
  if (session.metadata?.orderId) {
    const byId = await Order.findById(session.metadata.orderId).catch(() => null);
    if (byId) return byId;
  }
  if (session.metadata?.tranId) return Order.findOne({ tranId: session.metadata.tranId });
  if (session.client_reference_id) {
    return Order.findById(session.client_reference_id).catch(() => null);
  }
  return null;
};

/**
 * Idempotent Stripe success finalizer. Used by both the success-page verify
 * endpoint and the webhook, so a payment always lands in MongoDB exactly once.
 */
export const finalizeStripePayment = async (session) => {
  const order = await findOrderForSession(session);
  if (!order) throw new HttpError(404, 'Order not found for this Stripe session');
  if (session.metadata?.buyerEmail && session.metadata.buyerEmail !== order.buyerEmail) {
    throw new HttpError(403, 'Payment does not belong to this buyer');
  }

  if (order.paymentStatus === 'paid' && ['confirmed', 'dispatched', 'delivered'].includes(order.status)) {
    return order;
  }
  if (order.status === 'cancelled' && order.paymentStatus === 'refund_pending') {
    return order;
  }

  const paid = session.payment_status === 'paid';
  if (!paid) throw new HttpError(400, 'Stripe payment is not completed yet');

  const expectedMinor = Math.round(Number(order.totalAmount) * 100);
  if (Number(session.amount_total) !== expectedMinor) {
    throw new HttpError(400, 'Stripe amount does not match the order total');
  }
  if (session.currency && session.currency.toUpperCase() !== stripeCurrency().toUpperCase()) {
    throw new HttpError(400, 'Stripe currency does not match the order currency');
  }

  await savePayment(order, {
    status: 'VALID',
    valId: paymentIntentId(session),
    sessionId: session.id,
    cardType: methodOf(session),
  });

  // Atomic conditional update: never oversell a batch.
  const updated = await Batch.findOneAndUpdate(
    { _id: order.batchId, status: 'open', availableKg: { $gte: order.quantityKg } },
    { $inc: { availableKg: -order.quantityKg } },
    { new: true }
  );

  if (!updated) {
    order.status = 'cancelled';
    order.paymentStatus = 'refund_pending';
    await order.save();
    return order;
  }

  order.status = 'confirmed';
  order.paymentStatus = 'paid';
  await order.save();
  return order;
};

export const verifyCheckoutSession = async (sessionId, dbUser) => {
  if (!sessionId) throw new HttpError(400, 'session_id is required');
  const session = await retrieveCheckoutSession(sessionId);
  if (session.metadata?.buyerEmail && session.metadata.buyerEmail !== dbUser.email) {
    throw new HttpError(403, 'Forbidden');
  }
  return finalizeStripePayment(session);
};

export const markCheckoutAbandoned = async (sessionId, dbUser, status = 'CANCELLED') => {
  if (!sessionId) throw new HttpError(400, 'session_id is required');
  const session = await retrieveCheckoutSession(sessionId);
  if (session.metadata?.buyerEmail && session.metadata.buyerEmail !== dbUser.email) {
    throw new HttpError(403, 'Forbidden');
  }
  const order = await findOrderForSession(session);
  if (!order) throw new HttpError(404, 'Order not found for this Stripe session');

  if (order.paymentStatus === 'paid' && ['confirmed', 'dispatched', 'delivered'].includes(order.status)) {
    return order;
  }
  if (['pending', 'failed'].includes(order.status)) {
    order.status = 'failed';
    await order.save();
  }
  await savePayment(order, {
    status: status === 'FAILED' ? 'FAILED' : 'CANCELLED',
    valId: paymentIntentId(session),
    sessionId: session.id,
    cardType: methodOf(session),
  });
  return order;
};

export const expireCheckoutSession = async (session) => {
  const order = await findOrderForSession(session);
  if (!order) return null;
  if (order.paymentStatus === 'paid') return order;
  if (['pending', 'failed'].includes(order.status)) {
    order.status = 'failed';
    await order.save();
  }
  await savePayment(order, {
    status: 'FAILED',
    valId: paymentIntentId(session),
    sessionId: session.id,
    cardType: methodOf(session),
  });
  return order;
};

export const myPayments = (email) =>
  Payment.find({ buyerEmail: email }).sort({ createdAt: -1 }).lean();
