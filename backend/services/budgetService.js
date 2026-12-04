'use strict';
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { buildBudgets, monthRange, round2, summarizeBudgets } = require('./dashboardService');

/** Budgets for a month with how much of each has been used. Spent is always calculated, never stored. */
async function getBudgetsWithUsage(userId, month) {
  const { start, end } = monthRange(month);
  const [budgets, spentAgg] = await Promise.all([
    Budget.find({ userId, month }).sort({ category: 1 }).lean(),
    // aggregate() needs a real ObjectId for userId (req.user._id is one). See dashboardQueries.js.
    Transaction.aggregate([
      { $match: { userId, type: 'expense', date: { $gte: start, $lt: end } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]),
  ]);
  const categories = spentAgg.map((r) => ({ category: r._id, total: round2(r.total) }));
  const items = buildBudgets(budgets, categories).map((b) => ({ ...b, remaining: round2(b.limit - b.spent) }));
  return { month, items, summary: summarizeBudgets(items) };
}

module.exports = { getBudgetsWithUsage };
