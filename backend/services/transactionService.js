'use strict';
const Transaction = require('../models/Transaction');
const { baseKey, parseTransactionsCsv, planImport } = require('./csvImportService');
const { categorizeMany } = require('./smartCategorizer');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toUtcDate = (yyyyMmDd) => new Date(`${yyyyMmDd}T00:00:00.000Z`);

const SORTS = {
  date_desc: { date: -1, _id: -1 },
  date_asc: { date: 1, _id: 1 },
  amount_desc: { amount: -1, _id: -1 },
  amount_asc: { amount: 1, _id: 1 },
};

/**
 * Build the MongoDB filter for the list endpoint.
 * userId is ALWAYS first: this is the ownership guarantee for the whole feature.
 * User-provided search text is regex-escaped so it cannot inject patterns (ReDoS / NoSQL injection).
 */
function buildFilter(userId, q) {
  const filter = { userId };
  if (q.type) filter.type = q.type;
  if (q.category) filter.category = q.category;
  if (q.from || q.to) {
    filter.date = {};
    if (q.from) filter.date.$gte = toUtcDate(q.from);
    if (q.to) filter.date.$lte = toUtcDate(q.to);
  }
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [{ description: rx }, { category: rx }];
  }
  return filter;
}

async function listTransactions(userId, q) {
  const filter = buildFilter(userId, q);
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort(SORTS[q.sort]).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    Transaction.countDocuments(filter),
  ]);
  return {
    items,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) },
  };
}

const EXPORT_LIMIT = 10000;
const EXPORT_COLUMNS = ['date', 'type', 'amount', 'category', 'description'];

/**
 * Rows for download, using the same filters as the list. Capped, and the cap is reported so a
 * silently truncated file is never mistaken for a complete one.
 */
async function exportTransactions(userId, q) {
  const filter = buildFilter(userId, q);
  const [docs, total] = await Promise.all([
    Transaction.find(filter).sort(SORTS[q.sort]).limit(EXPORT_LIMIT).select('date type amount category description').lean(),
    Transaction.countDocuments(filter),
  ]);
  const rows = docs.map((t) => ({
    date: t.date.toISOString().slice(0, 10), type: t.type, amount: t.amount, category: t.category, description: t.description || '',
  }));
  return { rows, total, truncated: total > rows.length };
}

/**
 * Parse -> detect duplicates against the user's existing data -> (optionally) insert.
 * dryRun returns the same report without writing, so the UI can show a preview.
 */
async function importCsv(userId, csvText, dryRun) {
  const { rows, invalid } = parseTransactionsCsv(csvText); // throws on unusable files

  // Rows without a category in the file were given a keyword-rule guess by the parser.
  // Upgrade them with one batched ML request (falls back to the rule guess if ML is unavailable).
  const needsCategory = rows.filter((r) => r.categorySource === 'rule');
  const guesses = await categorizeMany(needsCategory.map((r) => ({ description: r.description, type: r.type })));
  needsCategory.forEach((row, i) => {
    row.category = guesses[i].category;
    row.categorySource = guesses[i].source;
    row.categoryConfidence = guesses[i].confidence;
  });

  // Count identical transactions the user already has inside the file's date range.
  const dates = rows.map((r) => r.date).sort();
  const existingCounts = new Map();
  if (rows.length) {
    const existing = await Transaction.find({
      userId,
      date: { $gte: toUtcDate(dates[0]), $lte: toUtcDate(dates[dates.length - 1]) },
    }).select('date type amount description').lean();
    for (const t of existing) {
      const key = baseKey({
        date: t.date.toISOString().slice(0, 10), type: t.type, amount: t.amount, description: t.description || '',
      });
      existingCounts.set(key, (existingCounts.get(key) || 0) + 1);
    }
  }

  const { fresh, duplicates } = planImport(rows, existingCounts);
  let imported = 0;
  let raceDuplicates = 0;

  if (!dryRun && fresh.length) {
    const docs = fresh.map(({ line, date, ...r }) => ({ ...r, date: toUtcDate(date), userId }));
    try {
      const inserted = await Transaction.insertMany(docs, { ordered: false });
      imported = inserted.length;
    } catch (err) {
      // ordered:false keeps inserting after a unique-index clash (two imports racing).
      if (err.code !== 11000 && !err.writeErrors) throw err;
      imported = err.result?.insertedCount ?? err.insertedDocs?.length ?? 0;
      raceDuplicates = fresh.length - imported;
    }
  }

  const preview = (list) => list.slice(0, 20).map(({ line, date, type, amount, description, category, categorySource, categoryConfidence }) => ({
    line, date, type, amount, description, category, categorySource, categoryConfidence,
  }));

  return {
    dryRun,
    summary: {
      totalRows: rows.length + invalid.length,
      valid: rows.length,
      toImport: fresh.length,
      duplicates: duplicates.length + raceDuplicates,
      invalid: invalid.length,
      imported,
    },
    invalid: invalid.slice(0, 50),
    duplicatePreview: preview(duplicates),
    importPreview: preview(fresh),
  };
}

module.exports = { buildFilter, listTransactions, exportTransactions, importCsv, toUtcDate, EXPORT_COLUMNS, EXPORT_LIMIT };
