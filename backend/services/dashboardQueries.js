'use strict';
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { buildDashboard, monthRange, shiftMonth } = require('./dashboardService');

const MONTH_FMT = { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } };

/**
 * Loads the raw numbers with MongoDB aggregations (the database does the summing, so we never
 * pull thousands of transactions into Node), then hands them to the pure calculator.
 *
 * IMPORTANT: aggregate() does NOT auto-cast ids like find() does. `userId` must already be an
 * ObjectId; req.user._id is, because it comes from a loaded Mongoose document.
 * Every pipeline starts with { $match: { userId } } so one user never touches another's data.
 */
async function getDashboard(userId, month, currency) {
  const monthlyPipeline = [
    { $match: { userId } },
    { $group: { _id: { month: MONTH_FMT, type: '$type' }, total: { $sum: '$amount' } } },
  ];

  // The selected month and the one before it are needed (for "vs last month" comparisons).
  // When no month is chosen we don't know "latest" yet, so category rows are fetched in a second step.
  const [monthlyAgg, recent] = await Promise.all([
    Transaction.aggregate(monthlyPipeline),
    Transaction.find({ userId }).sort({ date: -1, _id: -1 }).limit(6).lean(),
  ]);
  const monthlyRows = monthlyAgg.map((r) => ({ month: r._id.month, type: r._id.type, total: r.total }));

  const latest = monthlyRows.map((r) => r.month).sort().pop();
  const selected = month || latest || new Date().toISOString().slice(0, 7);

  const from = monthRange(shiftMonth(selected, -1)).start;
  const to = monthRange(selected).end;

  const [categoryAgg, budgets] = await Promise.all([
    Transaction.aggregate([
      { $match: { userId, type: 'expense', date: { $gte: from, $lt: to } } },
      { $group: { _id: { month: MONTH_FMT, category: '$category' }, total: { $sum: '$amount' } } },
    ]),
    Budget.find({ userId, month: selected }).lean(),
  ]);
  const categoryRows = categoryAgg.map((r) => ({ month: r._id.month, category: r._id.category, total: r.total }));

  return buildDashboard({ monthlyRows, categoryRows, budgets, recent, month: selected, currency });
}

module.exports = { getDashboard };
