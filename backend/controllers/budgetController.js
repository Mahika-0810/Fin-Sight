'use strict';
const Budget = require('../models/Budget');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getBudgetsWithUsage } = require('../services/budgetService');

const currentMonth = () => new Date().toISOString().slice(0, 7);

const findOwned = async (req) => {
  const budget = await Budget.findOne({ _id: req.params.id, userId: req.user._id });
  if (!budget) throw ApiError.notFound('Budget not found');
  return budget;
};

// GET /api/budgets?month=YYYY-MM
const list = asyncHandler(async (req, res) => {
  const month = req.validatedQuery.month || currentMonth();
  res.json({ success: true, ...(await getBudgetsWithUsage(req.user._id, month)) });
});

// POST /api/budgets
const create = asyncHandler(async (req, res) => {
  const { month, category, limit } = req.body;
  try {
    const budget = await Budget.create({ userId: req.user._id, month, category, limit });
    res.status(201).json({ success: true, budget });
  } catch (err) {
    // The unique index (user + month + category) is the real guard; this just words it nicely.
    if (err.code === 11000) throw ApiError.conflict(`You already have a ${category} budget for ${month}`);
    throw err;
  }
});

// PATCH /api/budgets/:id  (only the limit can change; month and category identify the budget)
const update = asyncHandler(async (req, res) => {
  const budget = await findOwned(req);
  budget.limit = req.body.limit;
  await budget.save();
  res.json({ success: true, budget });
});

// DELETE /api/budgets/:id
const remove = asyncHandler(async (req, res) => {
  const result = await Budget.deleteOne({ _id: req.params.id, userId: req.user._id });
  if (!result.deletedCount) throw ApiError.notFound('Budget not found');
  res.json({ success: true, message: 'Budget deleted' });
});

// POST /api/budgets/copy   { fromMonth, toMonth }
// Copies limits for categories that do not have a budget in toMonth yet. Never overwrites.
const copy = asyncHandler(async (req, res) => {
  const { fromMonth, toMonth } = req.body;
  const userId = req.user._id;
  const [source, existing] = await Promise.all([
    Budget.find({ userId, month: fromMonth }).lean(),
    Budget.find({ userId, month: toMonth }).select('category').lean(),
  ]);
  if (!source.length) throw ApiError.badRequest(`You have no budgets in ${fromMonth} to copy`);

  const have = new Set(existing.map((b) => b.category));
  const docs = source
    .filter((b) => !have.has(b.category))
    .map((b) => ({ userId, month: toMonth, category: b.category, limit: b.limit }));

  if (docs.length) await Budget.insertMany(docs, { ordered: false });
  res.status(201).json({ success: true, created: docs.length, skipped: source.length - docs.length });
});

module.exports = { list, create, update, remove, copy };
