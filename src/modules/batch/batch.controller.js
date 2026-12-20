import * as service from './batch.service.js';
import { asyncHandler } from '../../lib/http.js';

export const getBatches = asyncHandler(async (req, res) => {
  res.json(await service.listBatches(req.query));
});

export const getBatch = asyncHandler(async (req, res) => {
  res.json(await service.getBatchById(req.params.id));
});

export const postBatch = asyncHandler(async (req, res) => {
  const batch = await service.createBatch(req.body, req.dbUser);
  res.status(201).json(batch);
});

export const patchBatch = asyncHandler(async (req, res) => {
  res.json(await service.updateBatch(req.params.id, req.body, req.dbUser));
});

export const removeBatch = asyncHandler(async (req, res) => {
  res.json(await service.deleteBatch(req.params.id, req.dbUser));
});

export const patchBatchStatus = asyncHandler(async (req, res) => {
  res.json(await service.changeBatchStatus(req.params.id, req.body.status, req.dbUser));
});

export const getBatchOrdersHandler = asyncHandler(async (req, res) => {
  res.json(await service.getBatchOrders(req.params.id, req.dbUser));
});
