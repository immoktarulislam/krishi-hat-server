# KrishiHaat — API Server

Express 4 + MongoDB (Mongoose) + BetterAuth + Stripe + Google Gemini API for the KrishiHaat farm-to-home harvest pre-order platform.

- **Live API:** `https://krishi-hat-server.vercel.app`
- **Health check:** `GET /api/health`
- **Client repository:** `https://github.com/immoktarulislam/krishi-hat-client`

## Features

- **BetterAuth** (email/password + Google OAuth) with MongoDB adapter; additional fields `role`, `phone`, `district`, `address`, `farmName`, `isVerified`. Public signup can only create `user` or `operator`, never `admin`; new operators start unverified.
- **JWT role auth:** `POST /api/auth/token` mints a JWT for the active BetterAuth session; `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin` middlewares return 401/403.
- **Crops, batches, orders, payments** modules using exactly 5 own collections (`crops`, `batches`, `orders`, `payments` + BetterAuth `user`).
- **Server-side batch search/filter/sort/pagination** and server-side price calculation.
- **Stripe Checkout payments:** order creation returns a hosted Checkout URL; success verify and webhook save a `VALID` payment in MongoDB, atomically decrement `availableKg` (no overselling), and confirm the order. Sold-out race becomes `cancelled` / `refund_pending`.
- **AI (Gemini, server-side only):** buyer harvest assistant, operator batch description writer, and price suggestion. Default model `gemini-3.8-flash`.
- **Admin analytics** via MongoDB aggregation pipelines + pending operator verification.
- **Seed data:** 8 crops, 13 batches, 13 orders/payments, 5 accounts.

## Tech Stack

`express`, `cors`, `dotenv`, `mongoose`, `better-auth` + MongoDB adapter, `jsonwebtoken`, `stripe`, `nodemon`, `mongodb-memory-server`.

## Environment Variables (`.env`)

```env
PORT=5000
NODE_ENV=production
CLIENT_URL=https://krishi-hat-client.vercel.app
SERVER_URL=https://krishi-hat-server.vercel.app
ALLOWED_ORIGINS=https://krishi-hat-client.vercel.app

MONGO_URI=mongodb+srv://...
MONGODB_DB=krishihaat
USE_MEMORY_DB=false

BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=https://krishi-hat-server.vercel.app
JWT_SECRET=...

GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...

STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CURRENCY=bdt

GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.8-flash
```

Copy `.env.example` to `.env` for local setup. For a zero-config in-memory database set `USE_MEMORY_DB=true` (auto-seeds on start).

## API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/*` | Public | BetterAuth (signup, login, Google OAuth, session) |
| POST | `/api/auth/token` | Session | Mint JWT for Bearer auth |
| GET | `/api/crops` | Public | List crops |
| POST/PATCH/DELETE | `/api/crops/:id` | Admin | Crop CRUD |
| GET | `/api/batches` | Public | Search, filter, sort, paginate batches |
| GET | `/api/batches/:id` | Public | Batch details |
| POST | `/api/batches` | Verified operator | Create batch |
| PATCH/DELETE | `/api/batches/:id` | Owner operator | Edit/status/delete batch |
| POST | `/api/orders` | Buyer | Validate order, compute total, create Stripe Checkout Session |
| GET | `/api/orders/my` | Buyer | My orders |
| GET | `/api/orders/tran/:tranId` | Buyer | Order by transaction reference |
| GET | `/api/payments/my` | Buyer | Payment history |
| GET | `/api/payments/stripe/verify?session_id=` | Buyer | Verify paid Stripe session and finalize order |
| POST | `/api/payments/stripe/cancel` | Buyer | Mark cancelled/failed checkout |
| POST | `/api/payments/stripe/webhook` | Stripe signature | Webhook finalizer (raw body) |
| POST | `/api/ai/assistant` | Buyer | Harvest assistant chat |
| POST | `/api/ai/describe` | Operator | Batch description writer |
| POST | `/api/ai/price` | Operator | Price suggestion |
| GET | `/api/operator/stats` | Operator | Aggregation stats |
| GET | `/api/operator/batches` | Operator | Own batches |
| GET | `/api/admin/stats` | Admin | Analytics aggregation + chart data |
| GET/PATCH | `/api/admin/users` | Admin | List/verify operators |
| GET | `/api/admin/transactions` | Admin | Payments + valid revenue |
| PATCH | `/api/users/me` | User | Update profile |

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@krishihaat.com` | `Admin@1234` |
| Operator (verified) | `barind@krishihaat.com` | `Operator@1234` |
| Operator (verified) | `sundarban@krishihaat.com` | `Operator@1234` |
| Operator (unverified) | `pending@krishihaat.com` | `Operator@1234` |
| Buyer | `buyer@krishihaat.com` | `Buyer@1234` |

## Local Setup

```bash
npm install
# copy .env.example to .env and fill values
npm run dev        # http://localhost:5000
npm run seed -- --force
```

## Stripe Flow

1. `POST /api/orders` creates a `pending` order and a Stripe Checkout Session, returning `gatewayUrl`.
2. After payment, Stripe redirects to the client success page with `session_id`; client calls `GET /api/payments/stripe/verify`.
3. Server validates `payment_status === 'paid'`, amount and currency, saves a `VALID` payment in `payments`, decrements batch stock atomically, and marks the order `confirmed` / `paid`. Both verify and webhook are idempotent.

## Google Login

Create an OAuth 2.0 Web Client in Google Cloud Console and add:
- Authorized redirect URI: `https://krishi-hat-server.vercel.app/api/auth/callback/google` (and `http://localhost:5000/api/auth/callback/google` locally)
- Authorized JavaScript origin: `https://krishi-hat-client.vercel.app` (and `http://localhost:3000` locally)

Set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and `BETTER_AUTH_URL`.

## Deployment (Vercel)

`api/index.js` exports the Express app and `vercel.json` rewrites all paths to it. MongoDB connects once per warm serverless instance. Set all environment variables above in the Vercel project and deploy with root directory `server`.

## Git

```bash
git remote add origin https://github.com/immoktarulislam/krishi-hat-server.git
git push -u origin main
```
