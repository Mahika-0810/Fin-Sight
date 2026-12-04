'use strict';
const mongoose = require('mongoose');
const { EXPENSE_CATEGORIES, INCOME_CATEGORIES, TRANSACTION_TYPES } = require('../utils/constants');
const { FREQUENCIES } = require('../services/recurrence');

/**
 * A rule such as "rent, 18,000, monthly from 1 Jan". Real Transaction documents are created from it
 * on demand (see recurringService.materializeDue), so every other feature (dashboard, budgets,
 * analytics, export) keeps working on ordinary transactions and needs no special cases.
 */
const recurringRuleSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: TRANSACTION_TYPES, required: true },
    amount: { type: Number, required: true, min: [0.01, 'Amount must be greater than 0'], max: 1e9 },
    category: {
      type: String, required: true, trim: true,
      validate: {
        validator(value) { return (this.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).includes(value); },
        message: (p) => `"${p.value}" is not a valid category for this type`,
      },
    },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    frequency: { type: String, enum: FREQUENCIES, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    active: { type: Boolean, default: true },
    // How many occurrences have been turned into transactions, and when the next one is due.
    // nextDate is stored (not just derived) so "what is due now?" is one indexed query.
    occurrenceIndex: { type: Number, default: 0, min: 0 },
    nextDate: { type: Date },
  },
  { timestamps: true }
);

recurringRuleSchema.index({ userId: 1, createdAt: -1 });
recurringRuleSchema.index({ userId: 1, active: 1, nextDate: 1 });

module.exports = mongoose.models.RecurringRule || mongoose.model('RecurringRule', recurringRuleSchema);
