'use strict';
const { z } = require('zod');
const { EXPENSE_CATEGORIES, MONTH_REGEX } = require('../utils/constants');
const { parseDate } = require('../services/csvImportService');

const month = z.string({ required_error: 'Month is required' }).regex(MONTH_REGEX, 'Month must be in YYYY-MM format');
const money = (label, { allowZero = false } = {}) =>
  z.number({ required_error: `${label} is required`, invalid_type_error: `${label} must be a number` })
    [allowZero ? 'nonnegative' : 'positive'](`${label} must be ${allowZero ? 'zero or more' : 'greater than 0'}`)
    .max(1e10, `${label} is too large`)
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, `${label} can have at most 2 decimal places`);

const dateString = z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && parseDate(v) === v, 'Date must be a valid YYYY-MM-DD date');

// ---- budgets
const createBudgetSchema = z.object({
  month,
  category: z.enum(EXPENSE_CATEGORIES, { errorMap: () => ({ message: 'Choose a valid expense category' }) }),
  limit: money('Limit'),
});
const updateBudgetSchema = z.object({ limit: money('Limit') });
const budgetQuerySchema = z.object({ month: month.optional() });
const copyBudgetsSchema = z
  .object({ fromMonth: month, toMonth: month })
  .refine((v) => v.fromMonth !== v.toMonth, { message: 'Choose two different months', path: ['toMonth'] });

// ---- savings goals
const createGoalSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(80),
  targetAmount: money('Target'),
  currentAmount: money('Saved amount', { allowZero: true }).default(0),
  deadline: dateString.optional(),
});
const updateGoalSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
    targetAmount: money('Target').optional(),
    deadline: dateString.nullable().optional(), // null clears the deadline
  })
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

// Positive adds money, negative withdraws. Zero is meaningless.
const contributeSchema = z.object({
  amount: z
    .number({ required_error: 'Amount is required', invalid_type_error: 'Amount must be a number' })
    .refine((v) => v !== 0, 'Amount cannot be zero')
    .refine((v) => Math.abs(v) <= 1e10, 'Amount is too large')
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Amount can have at most 2 decimal places'),
});

module.exports = {
  createBudgetSchema, updateBudgetSchema, budgetQuerySchema, copyBudgetsSchema,
  createGoalSchema, updateGoalSchema, contributeSchema,
};
