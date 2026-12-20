import * as service from './user.service.js';
import { asyncHandler } from '../../lib/http.js';

export const me = asyncHandler(async (req, res) => {
  res.json(service.getMe(req.dbUser));
});

export const updateMe = asyncHandler(async (req, res) => {
  res.json(await service.updateMe(req.dbUser, req.body));
});
