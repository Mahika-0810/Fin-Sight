'use strict';
const mongoose = require('mongoose');
const { EXPENSE_CATEGORIES, MONTH_REGEX } = require('../utils/constants');

/**
 * One document = one category limit for one month, e.g. { month: "2026-11", category: "Dining", limit: 4000 }.
 * Spent amounts are NOT stored here: they are calculated from transactions so they can never go stale.
 */
const budgetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    month: { type: String, required: true, match: [MONTH_REGEX, 'Month must be in YYYY-MM format'] },
    category: { type: String, required: true, enum: { values: EXPENSE_CATEGORIES, message: 'Invalid expense category' } },
    limit: { type: Number, required: true, min: [1, 'Limit must be greater than 0'], max: 1e9 },
  },
  { timestamps: true }
);

// A user can have only one limit per category per month.
budgetSchema.index({ userId: 1, month: 1, category: 1 }, { unique: true });

module.exports = mongoose.models.Budget || mongoose.model('Budget', budgetSchema);
