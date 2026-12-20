import { Router } from 'express';
import { verifyUser, verifyOperator } from '../../middleware/auth.js';
import * as controller from './ai.controller.js';

const router = Router();

router.post('/assistant', verifyUser, controller.chat);
router.post('/describe', verifyOperator, controller.describe);
router.post('/price', verifyOperator, controller.price);

export const aiRoutes = router;
