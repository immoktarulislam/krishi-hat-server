import { Batch } from '../batch/batch.model.js';
import { Payment } from '../payment/payment.model.js';
import { Order } from '../order/order.model.js';
import { Crop } from '../crop/crop.model.js';
import { usersCol, findUserById } from '../../lib/db.js';
import { HttpError } from '../../lib/http.js';

export const listUsers = async (role) => {
  const query = role && role !== 'all' ? { role } : {};
  const users = await usersCol()
    .find(query, { projection: { password: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
  return users.map((u) => ({ ...u, _id: String(u._id) }));
};

export const verifyOperator = async (id, isVerified) => {
  const user = await findUserById(id);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.role !== 'operator') throw new HttpError(400, 'Only operator accounts can be verified');
  await usersCol().updateOne({ _id: user._id }, { $set: { isVerified: Boolean(isVerified), updatedAt: new Date() } });
  return { _id: String(user._id), isVerified: Boolean(isVerified) };
};

export const listAllBatches = (status) => {
  const query = status && status !== 'all' ? { status } : {};
  return Batch.find(query).sort({ createdAt: -1 }).lean();
};

export const listAllPayments = (status) => {
  const query = status && status !== 'all' ? { status } : {};
  return Payment.find(query).sort({ createdAt: -1 }).lean();
};

export const adminStats = async () => {
  const [userAgg, totalBatches, revenueAgg, revenueByCategory, ordersByMonth, recentBatches] =
    await Promise.all([
      usersCol()
        .aggregate([
          {
            $group: {
              _id: '$role',
              count: { $sum: 1 },
              pendingOperators: {
                $sum: { $cond: [{ $and: [{ $eq: ['$role', 'operator'] }, { $ne: ['$isVerified', true] }] }, 1, 0] },
              },
            },
          },
        ])
        .toArray(),
      Batch.countDocuments(),
      Payment.aggregate([
        { $match: { status: 'VALID' } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { status: 'VALID' } },
        { $lookup: { from: 'batches', localField: 'batchId', foreignField: '_id', as: 'batch' } },
        { $unwind: { path: '$batch', preserveNullAndEmptyArrays: true } },
        { $group: { _id: { $ifNull: ['$batch.category', 'Other'] }, revenue: { $sum: '$amount' } } },
        { $sort: { revenue: -1 } },
        { $project: { _id: 0, category: '$_id', revenue: 1 } },
      ]),
      Order.aggregate([
        { $match: { paymentStatus: 'paid' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            orders: { $sum: 1 },
            revenue: { $sum: '$totalAmount' },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: '$_id', orders: 1, revenue: 1 } },
      ]),
      Batch.find().sort({ createdAt: -1 }).limit(5).lean(),
    ]);

  const byRole = Object.fromEntries(userAgg.map((r) => [r._id || 'user', r.count]));
  const totalUsers = userAgg.reduce((a, r) => a + r.count, 0);
  const totalOperators = byRole.operator || 0;
  const pendingOperators = userAgg.reduce((a, r) => a + (r.pendingOperators || 0), 0);

  const [totalCrops, activeCrops, totalOrders] = await Promise.all([
    Crop.countDocuments(),
    Crop.countDocuments({ isActive: true }),
    Order.countDocuments(),
  ]);

  return {
    totalUsers,
    totalBuyers: byRole.user || 0,
    totalOperators,
    pendingOperators,
    totalBatches,
    totalCrops,
    activeCrops,
    totalOrders,
    totalRevenue: revenueAgg[0]?.total || 0,
    validPayments: revenueAgg[0]?.count || 0,
    revenueByCategory,
    ordersByMonth,
    recentBatches,
  };
};
