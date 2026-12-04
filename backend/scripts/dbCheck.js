'use strict';
/**
 * Verifies the real database setup. Run: npm run db:check
 * 1. connects to MONGODB_URI
 * 2. builds every index declared in the models
 * 3. proves the unique indexes work by inserting and then rolling back test data
 */
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const models = require('../models');

async function main() {
  const connected = await connectDB();
  if (!connected) throw new Error('Set MONGODB_URI in backend/.env first.');

  for (const [name, Model] of Object.entries(models)) {
    await Model.init(); // waits for index builds
    const indexes = await Model.collection.indexes();
    console.log(`\n${name}: ${indexes.map((i) => i.name).join(', ')}`);
  }

  // Uniqueness checks use a random throwaway userId, and everything is deleted afterwards.
  const userId = new mongoose.Types.ObjectId();
  const { Transaction, Budget } = models;
  const tx = { userId, type: 'expense', amount: 10, category: 'Dining', date: new Date(), importHash: 'dbcheck-hash' };
  const bud = { userId, month: '2026-11', category: 'Dining', limit: 100 };

  try {
    await Transaction.create(tx);
    await expectDuplicateError('duplicate importHash', () => Transaction.create(tx));
    await Budget.create(bud);
    await expectDuplicateError('duplicate budget', () => Budget.create(bud));
    console.log('\nUnique indexes enforced correctly.');
  } finally {
    await Transaction.deleteMany({ userId });
    await Budget.deleteMany({ userId });
    await mongoose.disconnect();
  }
}

async function expectDuplicateError(label, fn) {
  try {
    await fn();
  } catch (err) {
    if (err.code === 11000) return console.log(`  ok: ${label} rejected`);
    throw err;
  }
  throw new Error(`FAILED: ${label} was accepted`);
}

main().catch((err) => {
  console.error('db:check failed:', err.message);
  process.exit(1);
});
