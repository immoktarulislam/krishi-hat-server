import { Router } from 'express';
import { verifyUser } from '../../middleware/auth.js';
import * as controller from './payment.controller.js';

const router = Router();

router.get('/my', verifyUser, controller.myPayments);
router.get('/stripe/verify', verifyUser, controller.stripeVerify);
router.post('/stripe/cancel', verifyUser, controller.stripeCancel);

export const paymentRoutes = router;
