import { Crop } from './crop.model.js';
import { Batch } from '../batch/batch.model.js';
import { HttpError } from '../../lib/http.js';

const CATEGORIES = ['Fruit', 'Vegetable', 'Rice & Grain', 'Fish', 'Honey & Dairy', 'Spice'];

const validate = (data) => {
  if (!data.name?.trim()) throw new HttpError(400, 'Crop name is required');
  if (!CATEGORIES.includes(data.category)) throw new HttpError(400, 'Invalid crop category');
};

export const listCrops = ({ all = false } = {}) => {
  const query = all ? {} : { isActive: true };
  return Crop.find(query).sort({ createdAt: -1 }).lean();
};

export const createCrop = async (data) => {
  validate(data);
  const exists = await Crop.findOne({ name: new RegExp(`^${data.name.trim()}$`, 'i') });
  if (exists) throw new HttpError(409, 'A crop with this name already exists');
  return Crop.create({
    name: data.name.trim(),
    category: data.category,
    image: data.image || '',
    season: data.season || '',
    description: data.description || '',
    isActive: data.isActive !== false,
  });
};

export const updateCrop = async (id, data) => {
  const crop = await Crop.findById(id);
  if (!crop) throw new HttpError(404, 'Crop not found');
  if (data.name !== undefined) {
    if (!data.name.trim()) throw new HttpError(400, 'Crop name is required');
    const dup = await Crop.findOne({
      _id: { $ne: crop._id },
      name: new RegExp(`^${data.name.trim()}$`, 'i'),
    });
    if (dup) throw new HttpError(409, 'A crop with this name already exists');
    crop.name = data.name.trim();
  }
  if (data.category !== undefined) {
    if (!CATEGORIES.includes(data.category)) throw new HttpError(400, 'Invalid crop category');
    crop.category = data.category;
  }
  if (data.image !== undefined) crop.image = data.image;
  if (data.season !== undefined) crop.season = data.season;
  if (data.description !== undefined) crop.description = data.description;
  if (data.isActive !== undefined) crop.isActive = Boolean(data.isActive);
  await crop.save();
  return crop;
};

export const deleteCrop = async (id) => {
  const crop = await Crop.findById(id);
  if (!crop) throw new HttpError(404, 'Crop not found');
  const used = await Batch.exists({ cropId: crop._id });
  if (used) throw new HttpError(409, 'This crop is used by a batch. Deactivate it instead.');
  await crop.deleteOne();
  return { message: 'Crop deleted' };
};
