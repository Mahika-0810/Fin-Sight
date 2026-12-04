'use strict';
const mongoose = require('mongoose');

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: [true, 'Goal name is required'], trim: true, minlength: 2, maxlength: 80 },
    targetAmount: { type: Number, required: true, min: [1, 'Target must be greater than 0'], max: 1e10 },
    currentAmount: { type: Number, default: 0, min: [0, 'Saved amount cannot be negative'] },
    deadline: { type: Date },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// Derived values are virtuals, not stored, so they always match the numbers above.
savingsGoalSchema.virtual('progressPercent').get(function progressPercent() {
  return this.targetAmount > 0 ? Math.min(100, (this.currentAmount / this.targetAmount) * 100) : 0;
});
savingsGoalSchema.virtual('isCompleted').get(function isCompleted() {
  return this.currentAmount >= this.targetAmount;
});

savingsGoalSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.models.SavingsGoal || mongoose.model('SavingsGoal', savingsGoalSchema);
