'use strict';
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { categorizeOne } = require('../services/smartCategorizer');
const { EXPENSE_CATEGORIES, INCOME_CATEGORIES } = require('../utils/constants');
const { listTransactions, exportTransactions, importCsv, toUtcDate, EXPORT_COLUMNS } = require('../services/transactionService');
const { toCsv } = require('../utils/csv');

/**
 * Ownership rule used in every handler below: look things up with { _id, userId: req.user._id }.
 * Someone else's transaction therefore simply "does not exist" for you (404, not 403),
 * which also avoids revealing that the id is valid.
 */
const findOwned = async (req) => {
  const tx = await Transaction.findOne({ _id: req.params.id, userId: req.user._id });
  if (!tx) throw ApiError.notFound('Transaction not found');
  return tx;
};

// GET /api/transactions
const list = asyncHandler(async (req, res) => {
  const result = await listTransactions(req.user._id, req.validatedQuery);
  res.json({ success: true, ...result });
});

// GET /api/transactions/export?format=csv|json&<same filters as the list>
// The CSV uses the same columns the importer understands, so an export can be re-imported.
const exportAll = asyncHandler(async (req, res) => {
  const { format, ...filters } = req.validatedQuery;
  const { rows, total, truncated } = await exportTransactions(req.user._id, filters);
  const stamp = new Date().toISOString().slice(0, 10);
  res.set('X-Export-Truncated', String(truncated));
  res.set('Cache-Control', 'no-store');
  if (format === 'json') {
    res.set('Content-Disposition', `attachment; filename="finsight-transactions-${stamp}.json"`);
    return res.json({ success: true, total, truncated, transactions: rows });
  }
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="finsight-transactions-${stamp}.csv"`);
  return res.send(toCsv(EXPORT_COLUMNS, rows));
});

// GET /api/transactions/:id
const getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, transaction: await findOwned(req) });
});

// POST /api/transactions
const create = asyncHandler(async (req, res) => {
  const { type, amount, category, description, date } = req.body;

  const fields = { userId: req.user._id, type, amount, description, date: toUtcDate(date) };
  if (category) {
    Object.assign(fields, { category, categorySource: 'user' });
  } else {
    const guess = await categorizeOne(description, type);
    Object.assign(fields, { category: guess.category, categorySource: guess.source, categoryConfidence: guess.confidence });
  }

  const transaction = await Transaction.create(fields);
  res.status(201).json({ success: true, transaction });
});

// PATCH /api/transactions/:id
const update = asyncHandler(async (req, res) => {
  const tx = await findOwned(req);
  const { type, amount, category, description, date } = req.body;

  if (type !== undefined) tx.type = type;
  if (amount !== undefined) tx.amount = amount;
  if (description !== undefined) tx.description = description;
  if (date !== undefined) tx.date = toUtcDate(date);

  if (category !== undefined) {
    tx.category = category;
    tx.categorySource = 'user';
    tx.categoryConfidence = undefined;
  } else if (type !== undefined) {
    // The type changed but no new category was given. Mongoose only re-validates fields that
    // changed, so an old category that is invalid for the new type (e.g. "Dining" on income)
    // would slip through. Re-categorize in that case.
    const valid = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!valid.includes(tx.category)) {
      const guess = await categorizeOne(tx.description, type);
      tx.category = guess.category;
      tx.categorySource = guess.source;
      tx.categoryConfidence = guess.confidence;
    }
  }

  await tx.save(); // save() (not findOneAndUpdate) so the type-aware category validator runs
  res.json({ success: true, transaction: tx });
});

// DELETE /api/transactions/:id
const remove = asyncHandler(async (req, res) => {
  const result = await Transaction.deleteOne({ _id: req.params.id, userId: req.user._id });
  if (!result.deletedCount) throw ApiError.notFound('Transaction not found');
  res.json({ success: true, message: 'Transaction deleted' });
});

// POST /api/transactions/import   { csv: "...", dryRun: true|false }
const importTransactions = asyncHandler(async (req, res) => {
  // Unusable files (bad header, too many rows...) throw a 400 ApiError from the service.
  const report = await importCsv(req.user._id, req.body.csv, req.body.dryRun);
  res.status(report.dryRun ? 200 : 201).json({ success: true, ...report });
});

// POST /api/transactions/suggest-category   { description, type }
// Suggests a category from the keyword rules. needsReview = no rule matched (falls back to "Other").
const suggestCategory = asyncHandler(async (req, res) => {
  const suggestion = await categorizeOne(req.body.description, req.body.type);
  res.json({ success: true, suggestion });
});

module.exports = { exportAll, list, getOne, create, update, remove, importTransactions, suggestCategory };
