import { Router } from 'express';
import { verifyAdmin } from '../../middleware/auth.js';
import * as controller from './crop.controller.js';

const router = Router();

router.get('/', controller.getCrops);
router.get('/admin/all', verifyAdmin, controller.getAllCropsAdmin);
router.post('/', verifyAdmin, controller.postCrop);
router.patch('/:id', verifyAdmin, controller.patchCrop);
router.delete('/:id', verifyAdmin, controller.removeCrop);

export const cropRoutes = router;
