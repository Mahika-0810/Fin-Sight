'use strict';
/**
 * Creates a DEMO account filled with SAMPLE data so you can explore the app.
 *   npm run seed            create (or top up) the demo account
 *   npm run seed -- --reset wipe the demo account's data first
 *
 * All numbers are generated, not real. Refuses to run when NODE_ENV=production.
 */
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { connectDB } = require('../config/db');
const { User, Transaction, Budget, SavingsGoal } = require('../models');
const { generateSeedTransactions } = require('../utils/seedData');

const DEMO = { name: 'Demo User (sample data)', email: 'demo@finsight.dev', password: 'Demo@12345' };

async function main() {
  if (env.isProd) throw new Error('Refusing to seed demo data in production.');
  if (!(await connectDB())) throw new Error('Set MONGODB_URI in backend/.env first.');

  let user = await User.findOne({ email: DEMO.email });
  if (user && process.argv.includes('--reset')) {
    await Promise.all([
      Transaction.deleteMany({ userId: user._id }),
      Budget.deleteMany({ userId: user._id }),
      SavingsGoal.deleteMany({ userId: user._id }),
    ]);
    console.log('Cleared existing demo data.');
  }
  if (!user) {
    user = await User.create({ name: DEMO.name, email: DEMO.email, passwordHash: await bcrypt.hash(DEMO.password, 12) });
  }

  if (await Transaction.exists({ userId: user._id })) {
    console.log('Demo account already has data. Run "npm run seed -- --reset" to recreate it.');
  } else {
    const tx = generateSeedTransactions(6).map((t) => ({
      ...t, userId: user._id, date: new Date(`${t.date}T00:00:00.000Z`), categorySource: 'user',
    }));
    await Transaction.insertMany(tx);

    const month = new Date().toISOString().slice(0, 7);
    const limits = { Groceries: 10000, Dining: 4000, Transport: 2500, Shopping: 5000, Entertainment: 1500 };
    await Budget.insertMany(Object.entries(limits).map(([category, limit]) => ({ userId: user._id, month, category, limit })));
    await SavingsGoal.create({ userId: user._id, name: 'Emergency fund', targetAmount: 150000, currentAmount: 42000 });
    console.log(`Created ${tx.length} sample transactions, ${Object.keys(limits).length} budgets, 1 savings goal.`);
  }

  console.log(`\nDemo login:  ${DEMO.email}  /  ${DEMO.password}   (sample data only)`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('seed failed:', err.message);
  process.exit(1);
});
