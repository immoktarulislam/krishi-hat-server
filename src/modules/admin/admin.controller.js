import * as service from './admin.service.js';
import { asyncHandler } from '../../lib/http.js';

export const getUsers = asyncHandler(async (req, res) => {
  res.json(await service.listUsers(req.query.role));
});

export const patchVerify = asyncHandler(async (req, res) => {
  res.json(await service.verifyOperator(req.params.id, req.body.isVerified));
});

export const getBatches = asyncHandler(async (req, res) => {
  res.json(await service.listAllBatches(req.query.status));
});

export const getPayments = asyncHandler(async (req, res) => {
  res.json(await service.listAllPayments(req.query.status));
});

export const getStats = asyncHandler(async (req, res) => {
  res.json(await service.adminStats());
});
