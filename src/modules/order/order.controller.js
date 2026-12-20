import * as service from './order.service.js';
import { asyncHandler } from '../../lib/http.js';

export const postOrder = asyncHandler(async (req, res) => {
  res.status(201).json(await service.createOrder(req.body, req.dbUser));
});

export const getMyOrders = asyncHandler(async (req, res) => {
  res.json(await service.myOrders(req.dbUser.email, req.query.status));
});

export const getOrderByTran = asyncHandler(async (req, res) => {
  res.json(await service.orderByTran(req.params.tranId, req.dbUser));
});
