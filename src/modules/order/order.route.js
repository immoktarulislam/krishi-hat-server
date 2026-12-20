import { Router } from 'express';
import { verifyUser } from '../../middleware/auth.js';
import * as controller from './order.controller.js';

const router = Router();

router.post('/', verifyUser, controller.postOrder);
router.get('/my', verifyUser, controller.getMyOrders);
router.get('/tran/:tranId', verifyUser, controller.getOrderByTran);

export const orderRoutes = router;
