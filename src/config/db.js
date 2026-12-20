import mongoose from 'mongoose';

export const connectDB = async () => {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'krishihaat';
  const useMemory =
    process.env.USE_MEMORY_DB === 'true' ||
    (!uri && process.env.NODE_ENV !== 'production');

  if (useMemory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    global.__mongoMemoryServer = mongod;
    await mongoose.connect(mongod.getUri(dbName));
    console.log('📦 Using in-memory MongoDB (local demo mode)');
  } else {
    if (!uri) throw new Error('MONGO_URI / MONGODB_URI is required in production');
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 15000 });
  }

  console.log(`✅ MongoDB connected: ${mongoose.connection.name}`);
  return mongoose.connection;
};
