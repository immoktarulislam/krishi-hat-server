import * as service from './operator.service.js';
import { asyncHandler } from '../../lib/http.js';

export const stats = asyncHandler(async (req, res) => {
  res.json(await service.operatorStats(req.dbUser.email));
});

export const batches = asyncHandler(async (req, res) => {
  res.json(await service.myBatches(req.dbUser.email, req.query.status));
});
