import { Router } from 'express';
import { verifyOperator } from '../../middleware/auth.js';
import * as controller from './operator.controller.js';

const router = Router();
router.get('/stats', verifyOperator, controller.stats);
router.get('/batches', verifyOperator, controller.batches);

export const operatorRoutes = router;
