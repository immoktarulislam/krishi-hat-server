import { Router } from 'express';
import { verifyAdmin } from '../../middleware/auth.js';
import * as controller from './admin.controller.js';

const router = Router();

router.use(verifyAdmin);
router.get('/users', controller.getUsers);
router.patch('/users/:id/verify', controller.patchVerify);
router.get('/batches', controller.getBatches);
router.get('/payments', controller.getPayments);
router.get('/stats', controller.getStats);

export const adminRoutes = router;
