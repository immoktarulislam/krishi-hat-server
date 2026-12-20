import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';

export let auth;

const trustedOrigins = () => {
  const list = [
    process.env.CLIENT_URL,
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
    'http://localhost:3000',
  ]
    .map((s) => s?.trim())
    .filter(Boolean);
  return [...new Set(list)];
};

export const initAuth = (db, client) => {
  const isProd = process.env.NODE_ENV === 'production';

  auth = betterAuth({
    secret: process.env.BETTER_AUTH_SECRET || process.env.JWT_SECRET,
    baseURL: process.env.BETTER_AUTH_URL || process.env.SERVER_URL || 'http://localhost:5000',
    trustedOrigins: trustedOrigins(),
    database: mongodbAdapter(db, { client, transaction: false }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    socialProviders:
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            },
          }
        : {},
    user: {
      additionalFields: {
        role: { type: 'string', required: false, defaultValue: 'user', input: true },
        phone: { type: 'string', required: false, input: true },
        district: { type: 'string', required: false, input: true },
        address: { type: 'string', required: false, input: true },
        farmName: { type: 'string', required: false, input: true },
        isVerified: { type: 'boolean', required: false, defaultValue: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              role: ['user', 'operator'].includes(user.role) ? user.role : 'user',
              isVerified: false,
            },
          }),
        },
      },
    },
    advanced: {
      defaultCookieAttributes: {
        sameSite: isProd ? 'none' : 'lax',
        secure: isProd,
        httpOnly: true,
      },
    },
  });

  return auth;
};
