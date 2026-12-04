'use strict';
const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const { parseCsv } = require('../utils/csv');
const { categorize } = require('./categorizer');
const { EXPENSE_CATEGORIES, INCOME_CATEGORIES } = require('../utils/constants');

const MAX_ROWS = 2000;

// Accepted header names (lowercased, spaces/underscores removed) for each field.
const HEADER_ALIASES = {
  date: ['date', 'transactiondate', 'txndate', 'valuedate', 'postingdate'],
  description: ['description', 'details', 'narration', 'memo', 'particulars', 'payee', 'name'],
  amount: ['amount', 'value', 'transactionamount'],
  type: ['type', 'transactiontype', 'drcr'],
  category: ['category'],
};

const normaliseHeader = (h) => h.toLowerCase().replace(/[\s_-]/g, '');

function mapHeaders(headerRow) {
  const index = {};
  headerRow.forEach((h, i) => {
    const n = normaliseHeader(h);
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.includes(n) && index[field] === undefined) index[field] = i;
    }
  });
  return index;
}

/** Accepts YYYY-MM-DD, DD/MM/YYYY and DD-MM-YYYY (day first, as is usual in India). Returns "YYYY-MM-DD" or null. */
function parseDate(raw) {
  const s = String(raw || '').trim();
  let y; let m; let d;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) [, y, m, d] = match;
  else if ((match = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/))) [, d, m, y] = match;
  else return null;

  const dt = new Date(Date.UTC(+y, +m - 1, +d));
  // Round-trip check rejects impossible dates like 2026-02-30.
  if (dt.getUTCFullYear() !== +y || dt.getUTCMonth() !== +m - 1 || dt.getUTCDate() !== +d) return null;
  if (+y < 2000 || +y > 2100) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "₹1,200.50", "Rs. 300", "-45.5" -> number. Returns null when it is not a number. */
function parseAmount(raw) {
  const s = String(raw ?? '').replace(/[₹$€£\s,]|rs\.?/gi, '');
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

function parseType(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (['income', 'credit', 'cr', 'deposit'].includes(s)) return 'income';
  if (['expense', 'debit', 'dr', 'withdrawal'].includes(s)) return 'expense';
  return null;
}

/** Identical transactions share this key. Description is compared case- and space-insensitively. */
function baseKey({ date, type, amount, description }) {
  const desc = description.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${date}|${type}|${amount.toFixed(2)}|${desc}`;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

/**
 * Turn CSV text into validated rows. Pure function (no database).
 * If there is no "type" column, a negative amount is an expense and a positive one is income.
 *
 * @returns {{ rows: object[], invalid: {line:number, errors:string[]}[] }}
 * @throws ApiError (400) with a user-friendly message if the file itself is unusable.
 */
function parseTransactionsCsv(text) {
  const table = parseCsv(text);
  if (table.length < 2) throw ApiError.badRequest('The CSV needs a header row and at least one data row');
  if (table.length - 1 > MAX_ROWS) throw ApiError.badRequest(`Too many rows (${table.length - 1}). The limit is ${MAX_ROWS} per import`);

  const idx = mapHeaders(table[0]);
  const missing = ['date', 'description', 'amount'].filter((f) => idx[f] === undefined);
  if (missing.length) throw ApiError.badRequest(`Missing required column(s): ${missing.join(', ')}`);

  const rows = [];
  const invalid = [];

  table.slice(1).forEach((cells, i) => {
    const line = i + 2; // 1-based, counting the header
    const get = (f) => (idx[f] === undefined ? '' : (cells[idx[f]] ?? '').trim());
    const errors = [];

    const date = parseDate(get('date'));
    if (!date) errors.push('Invalid date (use YYYY-MM-DD or DD/MM/YYYY)');

    const description = get('description');
    if (!description) errors.push('Description is required');
    else if (description.length > 200) errors.push('Description is longer than 200 characters');

    const signed = parseAmount(get('amount'));
    if (signed === null) errors.push('Invalid amount');
    else if (signed === 0) errors.push('Amount cannot be zero');
    else if (Math.abs(signed * 100 - Math.round(signed * 100)) > 1e-6) errors.push('Amount can have at most 2 decimal places');
    else if (Math.abs(signed) > 1e9) errors.push('Amount is too large');

    let type = null;
    if (idx.type !== undefined && get('type')) {
      type = parseType(get('type'));
      if (!type) errors.push('Type must be income/expense (or credit/debit)');
    } else if (signed !== null) {
      type = signed < 0 ? 'expense' : 'income';
    }

    let category = get('category');
    if (category && type) {
      const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const match = list.find((c) => c.toLowerCase() === category.toLowerCase());
      if (match) category = match;
      else { errors.push(`Unknown ${type} category "${category}"`); category = ''; }
    }

    if (errors.length) return invalid.push({ line, errors });

    const amount = Math.abs(signed);
    const row = { line, date, type, amount, description };
    if (category) {
      row.category = category;
      row.categorySource = 'user';
    } else {
      const guess = categorize(description, type);
      row.category = guess.category;
      row.categorySource = 'rule';
      row.categoryConfidence = guess.confidence;
    }
    rows.push(row);
  });

  return { rows, invalid };
}

/**
 * Split valid rows into new rows and duplicates, and give new rows an importHash.
 *
 * Why occurrence counting? Two identical coffees on one day are legitimate, but re-importing
 * the same file must not double everything. So the nth identical row in the file is a duplicate
 * only if the database already holds at least n+1 identical transactions.
 *
 * @param {object[]} rows         output of parseTransactionsCsv
 * @param {Map<string, number>} existingCounts  baseKey -> how many identical rows the user already has
 */
function planImport(rows, existingCounts) {
  const seenInFile = new Map();
  const fresh = [];
  const duplicates = [];

  for (const row of rows) {
    const key = baseKey(row);
    const n = seenInFile.get(key) || 0;
    seenInFile.set(key, n + 1);

    if (n < (existingCounts.get(key) || 0)) {
      duplicates.push(row);
    } else {
      fresh.push({ ...row, importHash: sha(`${key}#${n}`) });
    }
  }
  return { fresh, duplicates };
}

module.exports = { parseTransactionsCsv, planImport, baseKey, parseDate, parseAmount, MAX_ROWS };
