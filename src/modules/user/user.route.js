import { Router } from 'express';
import * as controller from './user.controller.js';

const router = Router();
// verifyToken + DB user is attached by verifyUser? Use dedicated middleware chain
import { verifyToken } from '../../middleware/auth.js';
import { findUserByEmail } from '../../lib/db.js';

const attachUser = async (req, res, next) => {
  const u = await findUserByEmail(req.user.email);
  if (!u) return res.status(401).json({ message: 'User not found' });
  req.dbUser = u;
  req.user.role = u.role || 'user';
  next();
};

router.get('/me', verifyToken, attachUser, controller.me);
router.patch('/me', verifyToken, attachUser, controller.updateMe);

export const userRoutes = router;
