'use strict';
const { z } = require('zod');
const { EXPENSE_CATEGORIES, INCOME_CATEGORIES, TRANSACTION_TYPES } = require('../utils/constants');
const { parseDate } = require('../services/csvImportService');

const ALL_CATEGORIES = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

// "YYYY-MM-DD" only. Reuses the CSV date check so impossible dates (Feb 30) are rejected.
const dateString = z
  .string({ required_error: 'Date is required' })
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && parseDate(v) === v, 'Date must be a valid YYYY-MM-DD date');

const amount = z
  .number({ required_error: 'Amount is required', invalid_type_error: 'Amount must be a number' })
  .positive('Amount must be greater than 0')
  .max(1e9, 'Amount is too large')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Amount can have at most 2 decimal places');

const description = z.string().trim().max(200, 'Description must be at most 200 characters');

const createTransactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES, { errorMap: () => ({ message: 'Type must be income or expense' }) }),
  amount,
  // Optional: when missing, the rule-based categorizer picks one.
  category: z.enum(ALL_CATEGORIES, { errorMap: () => ({ message: 'Unknown category' }) }).optional(),
  description: description.default(''),
  date: dateString,
});

// PATCH: every field optional, but at least one must be present.
const updateTransactionSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES).optional(),
    amount: amount.optional(),
    category: z.enum(ALL_CATEGORIES, { errorMap: () => ({ message: 'Unknown category' }) }).optional(),
    description: description.optional(),
    date: dateString.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update');

// Filters shared by the list and export endpoints, so "export what I'm looking at" always matches.
const filterFields = {
  type: z.enum(TRANSACTION_TYPES).optional(),
  category: z.enum(ALL_CATEGORIES).optional(),
  search: z.string().trim().max(100).optional(),
  from: dateString.optional(),
  to: dateString.optional(),
  sort: z.enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc']).default('date_desc'),
};
const rangeOk = [(q) => !q.from || !q.to || q.from <= q.to, { message: '"from" must not be after "to"', path: ['from'] }];

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  ...filterFields,
}).refine(...rangeOk);

const exportQuerySchema = z.object({
  format: z.enum(['csv', 'json']).default('csv'),
  ...filterFields,
}).refine(...rangeOk);

const importSchema = z.object({
  csv: z.string({ required_error: 'CSV content is required' }).min(1, 'CSV content is required').max(1_000_000, 'CSV is too large (1 MB max)'),
  dryRun: z.boolean().default(false),
});

const suggestSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(200),
  type: z.enum(TRANSACTION_TYPES).default('expense'),
});

module.exports = {
  createTransactionSchema, updateTransactionSchema, listQuerySchema, exportQuerySchema, importSchema, suggestSchema,
};
