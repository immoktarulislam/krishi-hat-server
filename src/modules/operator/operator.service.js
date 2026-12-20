import { Batch } from '../batch/batch.model.js';
import { Order } from '../order/order.model.js';
import { Payment } from '../payment/payment.model.js';

export const operatorStats = async (email) => {
  const [batchAgg, orderAgg, paymentAgg] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail: email } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
          totalCapacityKg: { $sum: '$totalKg' },
        },
      },
    ]),
    Order.aggregate([
      {
        $match: {
          operatorEmail: email,
          paymentStatus: 'paid',
          status: { $in: ['confirmed', 'dispatched', 'delivered'] },
        },
      },
      { $group: { _id: null, totalKgSold: { $sum: '$quantityKg' }, paidOrders: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { operatorEmail: email, status: 'VALID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } },
    ]),
  ]);
  return {
    totalBatches: batchAgg[0]?.totalBatches || 0,
    openBatches: batchAgg[0]?.openBatches || 0,
    totalCapacityKg: batchAgg[0]?.totalCapacityKg || 0,
    totalKgSold: orderAgg[0]?.totalKgSold || 0,
    paidOrders: orderAgg[0]?.paidOrders || 0,
    totalRevenue: paymentAgg[0]?.totalRevenue || 0,
  };
};

export const myBatches = (email, status) => {
  const query = { operatorEmail: email };
  if (status && status !== 'all') query.status = status;
  return Batch.find(query).sort({ createdAt: -1 }).lean();
};
