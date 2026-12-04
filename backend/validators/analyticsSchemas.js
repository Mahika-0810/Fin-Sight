'use strict';
const { z } = require('zod');
const { parseDate } = require('../services/csvImportService');
const { daysBetween, MAX_RANGE_DAYS } = require('../services/analyticsService');

const dateString = z
  .string({ required_error: 'Date is required' })
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && parseDate(v) === v, 'Date must be a valid YYYY-MM-DD date');

const analyticsQuerySchema = z
  .object({ from: dateString, to: dateString })
  .superRefine((q, ctx) => {
    if (q.from > q.to) {
      ctx.addIssue({ code: 'custom', path: ['from'], message: '"from" must not be after "to"' });
    } else if (daysBetween(q.from, q.to) > MAX_RANGE_DAYS) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'Range is too long (10 years max)' });
    }
  });

module.exports = { analyticsQuerySchema };
