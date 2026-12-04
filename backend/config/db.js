'use strict';
const mongoose = require('mongoose');
const { env } = require('./env');

/**
 * Connect to MongoDB. Returns true on success, false if no URI is configured.
 * We throw on a real connection failure so the process doesn't run half-alive.
 */
async function connectDB() {
  if (!env.mongoUri) {
    console.warn('[db] MONGODB_URI not set - starting without a database connection.');
    return false;
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 });
  console.log('[db] MongoDB connected');
  return true;
}

module.exports = { connectDB };
