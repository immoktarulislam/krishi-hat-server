import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { connectDB } from './config/db.js';
import { auth, initAuth } from './config/auth.js';
import { signToken } from './lib/jwt.js';
import { findUserByEmail } from './lib/db.js';
import { cropRoutes } from './modules/crop/crop.route.js';
import { batchRoutes } from './modules/batch/batch.route.js';
import { orderRoutes } from './modules/order/order.route.js';
import { paymentRoutes } from './modules/payment/payment.route.js';
import { stripeWebhook } from './modules/payment/payment.controller.js';
import { aiRoutes } from './modules/ai/ai.route.js';
import { operatorRoutes } from './modules/operator/operator.route.js';
import { adminRoutes } from './modules/admin/admin.route.js';
import { userRoutes } from './modules/user/user.route.js';

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:3000',
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  'http://localhost:3000',
];
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);

let authHandler;
let readyPromise;

/** Connect MongoDB + init BetterAuth exactly once per process (safe for serverless). */
export const ensureReady = async () => {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDB();
      const db = mongoose.connection.db;
      const client = mongoose.connection.getClient();
      initAuth(db, client);
      authHandler = toNodeHandler(auth);

      const useMemory =
        process.env.USE_MEMORY_DB === 'true' ||
        (!process.env.MONGO_URI && !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production');
      if (useMemory) {
        const { runSeed } = await import('./seed.js');
        await runSeed({ silent: true });
      }
    })();
    try {
      await readyPromise;
    } catch (err) {
      readyPromise = null;
      throw err;
    }
  }
  return readyPromise;
};

app.use(async (req, res, next) => {
  try {
    await ensureReady();
    next();
  } catch (err) {
    next(err);
  }
});

// Issue our JWT for the logged-in BetterAuth session (client stores & sends as Bearer)
app.post('/api/auth/token', express.json(), async (req, res) => {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session?.user) return res.status(401).json({ message: 'Not authenticated' });
    const dbUser = await findUserByEmail(session.user.email);
    if (!dbUser) return res.status(401).json({ message: 'User not found' });
    const token = signToken(dbUser);
    const { password, ...safeUser } = dbUser;
    res.json({ token, user: { ...safeUser, _id: String(dbUser._id), id: String(dbUser._id) } });
  } catch (err) {
    console.error('Token error:', err.message);
    res.status(500).json({ message: 'Could not create token' });
  }
});

// BetterAuth handler needs the raw request body, so it is mounted before body parsers.
app.all('/api/auth/*', (req, res) => authHandler(req, res));

// Stripe webhook must receive the untouched raw body for signature verification.
app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json' }), stripeWebhook);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) =>
  res.json({ status: 'ok', service: 'krishihat-api', time: new Date().toISOString() })
);

app.use('/api/crops', cropRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/operator', operatorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';
  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid ID format';
  }
  if (err.code === 11000) {
    status = 409;
    message = 'Duplicate value: a record with this unique field already exists';
  }
  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(', ');
  }
  if (status >= 500) console.error('Server error:', err);
  res.status(status).json({ message });
});

export default app;

const isDirectRun = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/src/index.js');

if (isDirectRun) {
  const PORT = process.env.PORT || 5000;
  ensureReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`KrishiHaat API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
