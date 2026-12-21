import { Batch } from './batch.model.js';
import { Crop } from '../crop/crop.model.js';
import { Order } from '../order/order.model.js';
import { HttpError, cleanImage } from '../../lib/http.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const num = (v, name, { min = 0, integer = false, allowZero = false } = {}) => {
  const n = Number(v);
  if (!Number.isFinite(n) || (allowZero ? n < min : n <= min) || (integer && !Number.isInteger(n)))
    throw new HttpError(400, `${name} must be a valid ${integer ? 'whole ' : ''}number`);
  return n;
};

const validateCore = (data, { partial = false } = {}) => {
  const out = {};
  const has = (k) => data[k] !== undefined;
  if (!partial || has('title')) {
    if (!data.title?.trim()) throw new HttpError(400, 'Title is required');
    out.title = data.title.trim();
  }
  if (!partial || has('district')) {
    if (!data.district?.trim()) throw new HttpError(400, 'District is required');
    out.district = data.district;
  }
  if (!partial || has('harvestDate')) {
    const d = new Date(data.harvestDate);
    if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Harvest date is required');
    if (!partial && d < new Date()) throw new HttpError(400, 'Harvest date must be in the future');
    out.harvestDate = d;
  }
  if (!partial || has('totalKg')) out.totalKg = num(data.totalKg, 'Total Kg');
  if (!partial || has('pricePerKg')) out.pricePerKg = num(data.pricePerKg, 'Price per Kg');
  if (!partial || has('minOrderKg')) out.minOrderKg = num(data.minOrderKg, 'Minimum order', { integer: true });
  if (!partial || has('deliveryCharge'))
    out.deliveryCharge = num(data.deliveryCharge ?? 0, 'Delivery charge', { min: 0, allowZero: true });
  if (has('description')) out.description = data.description || '';
  if (has('image')) out.image = cleanImage(data.image, { maxLength: 1200000 });
  if (has('cropId')) {
    out.cropId = data.cropId;
  }
  return out;
};

export const listBatches = async (query) => {
  const { search, category, district, sort } = query;
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 9));

  const filter = { status: 'open' };
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: rx }, { cropName: rx }];
  }
  if (category) filter.category = category;
  if (district) filter.district = district;
  if (query.available === 'true') filter.availableKg = { $gt: 0 };
  if (query.openNow === 'true') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    filter.harvestDate = { $gte: today };
  }

  const sortMap = {
    'price-asc': { pricePerKg: 1 },
    'price-desc': { pricePerKg: -1 },
    harvest: { harvestDate: 1 },
    latest: { createdAt: -1 },
  };
  const sortBy = sortMap[sort] || { createdAt: -1 };

  const [batches, total] = await Promise.all([
    Batch.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
    Batch.countDocuments(filter),
  ]);
  return { batches, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
};

export const getBatchById = async (id) => {
  const batch = await Batch.findById(id).lean().catch(() => null);
  if (!batch) throw new HttpError(404, 'Batch not found');
  return batch;
};

export const createBatch = async (data, operator) => {
  const core = validateCore(data);
  const crop = await Crop.findById(core.cropId);
  if (!crop) throw new HttpError(404, 'Crop not found');
  if (!crop.isActive) throw new HttpError(400, 'Selected crop is inactive');
  if (core.minOrderKg > core.totalKg) throw new HttpError(400, 'Minimum order cannot exceed total kg');

  const batch = await Batch.create({
    ...core,
    cropName: crop.name,
    category: crop.category,
    availableKg: core.totalKg,
    status: 'open',
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName || operator.name,
  });
  return batch;
};

const ownedBatch = async (id, operator) => {
  const batch = await Batch.findById(id).catch(() => null);
  if (!batch) throw new HttpError(404, 'Batch not found');
  if (batch.operatorEmail !== operator.email) throw new HttpError(403, 'You do not own this batch');
  return batch;
};

export const updateBatch = async (id, data, operator) => {
  const batch = await ownedBatch(id, operator);
  if (batch.status !== 'open') throw new HttpError(400, 'Only open batches can be edited');
  const updates = validateCore(data, { partial: true });

  if (updates.cropId) {
    const crop = await Crop.findById(updates.cropId);
    if (!crop) throw new HttpError(404, 'Crop not found');
    if (!crop.isActive) throw new HttpError(400, 'Selected crop is inactive');
    updates.cropName = crop.name;
    updates.category = crop.category;
  }
  const sold = batch.totalKg - batch.availableKg;
  const newTotal = updates.totalKg ?? batch.totalKg;
  if (newTotal < sold) throw new HttpError(400, `Total kg cannot be lower than already sold (${sold} kg)`);
  updates.availableKg = newTotal - sold;
  const newMin = updates.minOrderKg ?? batch.minOrderKg;
  if (newMin > newTotal) throw new HttpError(400, 'Minimum order cannot exceed total kg');

  Object.assign(batch, updates);
  await batch.save();
  return batch;
};

export const deleteBatch = async (id, operator) => {
  const batch = await ownedBatch(id, operator);
  const paidOrders = await Order.countDocuments({
    batchId: batch._id,
    $or: [{ paymentStatus: 'paid' }, { status: { $in: ['confirmed', 'dispatched', 'delivered'] } }],
  });
  if (paidOrders > 0) throw new HttpError(400, 'Cannot delete a batch that has confirmed orders');
  await Order.deleteMany({ batchId: batch._id, status: { $in: ['pending', 'failed'] } });
  await batch.deleteOne();
  return { message: 'Batch deleted' };
};

const TRANSITIONS = {
  open: ['dispatched', 'cancelled'],
  dispatched: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const changeBatchStatus = async (id, newStatus, operator) => {
  const batch = await ownedBatch(id, operator);
  if (!TRANSITIONS[batch.status]?.includes(newStatus))
    throw new HttpError(400, `Cannot change status from ${batch.status} to ${newStatus}`);

  batch.status = newStatus;
  await batch.save();

  if (newStatus === 'dispatched') {
    await Order.updateMany(
      { batchId: batch._id, status: 'confirmed' },
      { $set: { status: 'dispatched' } }
    );
  } else if (newStatus === 'delivered') {
    await Order.updateMany(
      { batchId: batch._id, status: 'dispatched' },
      { $set: { status: 'delivered' } }
    );
  } else if (newStatus === 'cancelled') {
    await Order.updateMany(
      { batchId: batch._id, status: { $in: ['confirmed', 'dispatched'] } },
      { $set: { status: 'cancelled', paymentStatus: 'refund_pending' } }
    );
  }
  return batch;
};

export const getBatchOrders = async (id, operator) => {
  const batch = await ownedBatch(id, operator);
  const orders = await Order.find({ batchId: batch._id }).sort({ createdAt: -1 }).lean();
  return { batch, orders };
};
