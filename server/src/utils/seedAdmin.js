/**
 * Secure admin bootstrap script.
 * Reads ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_NAME from environment variables.
 * Never hardcodes credentials.
 */
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

dotenv.config();

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Platform Admin').trim();

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required.');
  }
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  await connectDB(process.env.MONGODB_URI);

  let user = await User.findOne({ email });
  if (user) {
    user.role = 'admin';
    user.isSuspended = false;
    await user.save();
    console.log(`Existing user promoted to admin: ${email}`);
  } else {
    user = await User.create({
      name,
      email,
      password,
      role: 'admin',
      bio: 'Platform Administrator'
    });
    console.log(`Admin account created: ${email}`);
  }

  await mongoose.disconnect();
};

seedAdmin().catch((err) => {
  console.error('Admin seed failed:', err.message);
  process.exit(1);
});
