import * as service from './crop.service.js';
import { asyncHandler } from '../../lib/http.js';

export const getCrops = asyncHandler(async (req, res) => {
  const crops = await service.listCrops({ all: req.query.all === 'true' });
  res.json(crops);
});

export const getAllCropsAdmin = asyncHandler(async (req, res) => {
  res.json(await service.listCrops({ all: true }));
});

export const postCrop = asyncHandler(async (req, res) => {
  res.status(201).json(await service.createCrop(req.body));
});

export const patchCrop = asyncHandler(async (req, res) => {
  res.json(await service.updateCrop(req.params.id, req.body));
});

export const removeCrop = asyncHandler(async (req, res) => {
  res.json(await service.deleteCrop(req.params.id));
});
