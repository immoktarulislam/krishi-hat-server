import crypto from 'crypto';
import { Order } from './order.model.js';
import { Batch } from '../batch/batch.model.js';
import { createCheckoutSession } from '../../lib/stripe.js';
import { HttpError, asyncHandler } from '../../lib/http.js';

export const createOrder = async (data, dbUser) => {
  const { batchId, quantityKg, buyerPhone, deliveryAddress, deliveryDistrict } = data || {};
  if (!batchId) throw new HttpError(400, 'Batch is required');
  const batch = await Batch.findById(batchId).catch(() => null);
  if (!batch) throw new HttpError(404, 'Batch not found');
  if (batch.status !== 'open') throw new HttpError(400, 'This batch is not open for orders');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (new Date(batch.harvestDate) < today) throw new HttpError(400, 'Orders are closed: harvest date has passed');

  const qty = Number(quantityKg);
  if (!Number.isInteger(qty) || qty <= 0) throw new HttpError(400, 'Quantity must be a whole number');
  if (qty < batch.minOrderKg) throw new HttpError(400, `Minimum order is ${batch.minOrderKg} kg`);
  if (qty > batch.availableKg) throw new HttpError(400, `Only ${batch.availableKg} kg is available`);
  if (!buyerPhone?.trim()) throw new HttpError(400, 'Phone is required');
  if (!deliveryDistrict?.trim()) throw new HttpError(400, 'Delivery district is required');
  if (!deliveryAddress?.trim()) throw new HttpError(400, 'Delivery address is required');

  const totalAmount = qty * batch.pricePerKg + batch.deliveryCharge;
  const tranId = `KH-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: dbUser.name,
    buyerEmail: dbUser.email,
    buyerPhone: buyerPhone.trim(),
    deliveryAddress: deliveryAddress.trim(),
    deliveryDistrict,
    quantityKg: qty,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: 'pending',
    paymentStatus: 'unpaid',
    tranId,
  });

  try {
    const session = await createCheckoutSession({ order });
    return { order, gatewayUrl: session.url, sessionId: session.sessionId };
  } catch (err) {
    order.status = 'failed';
    await order.save();
    throw new HttpError(502, `Payment gateway error: ${err.message}`);
  }
};

export const myOrders = (email, status) => {
  const query = { buyerEmail: email };
  if (status && status !== 'all') query.status = status;
  return Order.find(query).sort({ createdAt: -1 }).lean();
};

export const orderByTran = async (tranId, dbUser) => {
  const order = await Order.findOne({ tranId }).lean();
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.buyerEmail !== dbUser.email) throw new HttpError(403, 'Forbidden');
  return order;
};
