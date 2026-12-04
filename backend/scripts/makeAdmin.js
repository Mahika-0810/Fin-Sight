'use strict';
/**
 * Grant (or revoke) the admin role from the command line. This is the ONLY way to create the first
 * admin: there is deliberately no public API for it.
 *   npm run make-admin -- someone@example.com
 *   npm run make-admin -- someone@example.com --revoke
 */
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email || email.startsWith('--')) throw new Error('Usage: npm run make-admin -- <email> [--revoke]');
  if (!(await connectDB())) throw new Error('Set MONGODB_URI in backend/.env first.');

  const role = process.argv.includes('--revoke') ? 'user' : 'admin';
  const user = await User.findOneAndUpdate({ email }, { role }, { new: true });
  if (!user) throw new Error(`No user with email ${email}. Register the account first.`);
  console.log(`${user.email} is now: ${user.role}`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('make-admin failed:', err.message);
  process.exit(1);
});
