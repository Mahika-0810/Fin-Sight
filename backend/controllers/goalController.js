'use strict';
const SavingsGoal = require('../models/SavingsGoal');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const toUtcDate = (s) => new Date(`${s}T00:00:00.000Z`);

const findOwned = async (req) => {
  const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user._id });
  if (!goal) throw ApiError.notFound('Savings goal not found');
  return goal;
};

// GET /api/goals
const list = asyncHandler(async (req, res) => {
  const goals = await SavingsGoal.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, goals }); // documents (not lean) so progressPercent / isCompleted are included
});

// POST /api/goals
const create = asyncHandler(async (req, res) => {
  const { name, targetAmount, currentAmount, deadline } = req.body;
  const goal = await SavingsGoal.create({
    userId: req.user._id, name, targetAmount, currentAmount, ...(deadline && { deadline: toUtcDate(deadline) }),
  });
  res.status(201).json({ success: true, goal });
});

// PATCH /api/goals/:id
const update = asyncHandler(async (req, res) => {
  const goal = await findOwned(req);
  const { name, targetAmount, deadline } = req.body;
  if (name !== undefined) goal.name = name;
  if (targetAmount !== undefined) goal.targetAmount = targetAmount;
  if (deadline !== undefined) goal.deadline = deadline === null ? undefined : toUtcDate(deadline);
  await goal.save();
  res.json({ success: true, goal });
});

// DELETE /api/goals/:id
const remove = asyncHandler(async (req, res) => {
  const result = await SavingsGoal.deleteOne({ _id: req.params.id, userId: req.user._id });
  if (!result.deletedCount) throw ApiError.notFound('Savings goal not found');
  res.json({ success: true, message: 'Savings goal deleted' });
});

// POST /api/goals/:id/contribute   { amount }   positive = add money, negative = withdraw
const contribute = asyncHandler(async (req, res) => {
  const { amount } = req.body;

  // One atomic update, so two simultaneous contributions cannot overwrite each other.
  // The filter refuses a withdrawal larger than what is saved; $round keeps 2 decimals exact.
  const filter = { _id: req.params.id, userId: req.user._id };
  if (amount < 0) filter.currentAmount = { $gte: -amount };

  const goal = await SavingsGoal.findOneAndUpdate(
    filter,
    [{ $set: { currentAmount: { $round: [{ $add: ['$currentAmount', amount] }, 2] } } }],
    { new: true }
  );
  if (goal) return res.json({ success: true, goal });

  // Not updated: either it is not yours / does not exist, or the withdrawal was too large.
  if (await SavingsGoal.exists({ _id: req.params.id, userId: req.user._id })) {
    throw ApiError.badRequest('Validation failed', { amount: 'You cannot withdraw more than you have saved' });
  }
  throw ApiError.notFound('Savings goal not found');
});

module.exports = { list, create, update, remove, contribute };
