import { verifyJwt } from '../lib/jwt.js';
import { findUserByEmail } from '../lib/db.js';

const send = (res, code, message) => res.status(code).json({ message });

export const verifyToken = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return send(res, 401, 'Unauthorized: token missing');
  try {
    req.user = verifyJwt(token);
    next();
  } catch {
    return send(res, 401, 'Unauthorized: invalid or expired token');
  }
};

const loadUser = async (req, res, next) => {
  const user = await findUserByEmail(req.user?.email);
  if (!user) return send(res, 401, 'Unauthorized: user not found');
  req.dbUser = user;
  req.user.role = user.role || 'user';
  next();
};

export const verifyUser = [verifyToken, loadUser, (req, res, next) => {
  if (req.dbUser.role !== 'user') return send(res, 403, 'Forbidden: buyers only');
  next();
}];

export const verifyOperator = [verifyToken, loadUser, (req, res, next) => {
  if (req.dbUser.role !== 'operator') return send(res, 403, 'Forbidden: operators only');
  next();
}];

export const verifyVerifiedOperator = [...verifyOperator, (req, res, next) => {
  if (!req.dbUser.isVerified) return send(res, 403, 'Your operator account is not verified yet');
  next();
}];

export const verifyAdmin = [verifyToken, loadUser, (req, res, next) => {
  if (req.dbUser.role !== 'admin') return send(res, 403, 'Forbidden: admins only');
  next();
}];
