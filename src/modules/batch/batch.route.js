import { Router } from 'express';
import { verifyOperator, verifyVerifiedOperator } from '../../middleware/auth.js';
import * as controller from './batch.controller.js';

const router = Router();

// Public
router.get('/', controller.getBatches);
router.get('/:id', controller.getBatch);

// Verified operator
router.post('/', verifyVerifiedOperator, controller.postBatch);
router.patch('/:id', verifyVerifiedOperator, controller.patchBatch);
router.delete('/:id', verifyVerifiedOperator, controller.removeBatch);
router.patch('/:id/status', verifyVerifiedOperator, controller.patchBatchStatus);

// Operator (owner)
router.get('/:id/orders', verifyOperator, controller.getBatchOrdersHandler);

export const batchRoutes = router;
