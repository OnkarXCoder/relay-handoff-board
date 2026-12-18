import mongoose from 'mongoose';

export const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/relay';

export function connectDatabase(uri = mongoUri, options = {}) {
  return mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 5000,
    bufferCommands: false,
    ...options,
  }).asPromise();
}
