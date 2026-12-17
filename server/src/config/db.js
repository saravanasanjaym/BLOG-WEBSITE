const mongoose = require('mongoose');

/**
 * Connect to MongoDB using the provided connection URI.
 * Throws if the URI is missing or connection fails.
 */
const connectDB = async (uri) => {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000
  });
  return conn;
};

module.exports = connectDB;
