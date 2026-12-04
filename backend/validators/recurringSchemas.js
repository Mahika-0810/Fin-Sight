'use strict';
const { z } = require('zod');
const { EXPENSE_CATEGORIES, INCOME_CATEGORIES, TRANSACTION_TYPES } = require('../utils/constants');
const { FREQUENCIES } = require('../services/recurrence');
const { parseDate } = require('../services/csvImportService');

const dateString = z
  .string({ required_error: 'Date is required' })
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && parseDate(v) === v, 'Date must be a valid YYYY-MM-DD date');

const amount = z
  .number({ required_error: 'Amount is required', invalid_type_error: 'Amount must be a number' })
  .positive('Amount must be greater than 0')
  .max(1e9, 'Amount is too large')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Amount can have at most 2 decimal places');

const ALL = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];
const category = z.enum(ALL, { errorMap: () => ({ message: 'Unknown category' }) });
const description = z.string().trim().max(200, 'Description must be at most 200 characters');

// Start dates must be recent enough to be plausible: a typo like 1999 would otherwise backfill hundreds of transactions.
const yearsFrom = (n) => new Date(Date.now() + n * 365 * 86400000).toISOString().slice(0, 10);

const createRecurringSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES, { errorMap: () => ({ message: 'Type must be income or expense' }) }),
    amount,
    category,
    description: description.default(''),
    frequency: z.enum(FREQUENCIES, { errorMap: () => ({ message: 'Frequency must be weekly, monthly or yearly' }) }),
    startDate: dateString,
    endDate: dateString.optional(),
  })
  .superRefine((v, ctx) => {
    const allowed = v.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!allowed.includes(v.category)) ctx.addIssue({ code: 'custom', path: ['category'], message: `Not a valid ${v.type} category` });
    if (v.startDate < yearsFrom(-3)) ctx.addIssue({ code: 'custom', path: ['startDate'], message: 'Start date can be at most 3 years ago' });
    if (v.startDate > yearsFrom(1)) ctx.addIssue({ code: 'custom', path: ['startDate'], message: 'Start date can be at most 1 year ahead' });
    if (v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'End date must not be before the start date' });
  });

const updateRecurringSchema = z
  .object({
    amount: amount.optional(),
    category: category.optional(),
    description: description.optional(),
    endDate: dateString.nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

module.exports = { createRecurringSchema, updateRecurringSchema };
