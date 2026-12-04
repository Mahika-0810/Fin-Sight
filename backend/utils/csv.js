'use strict';
const ApiError = require('./ApiError');

/**
 * Minimal RFC 4180 CSV parser: quoted fields, "" escapes, commas and newlines inside quotes,
 * CRLF or LF line endings, UTF-8 BOM. Returns an array of rows (arrays of strings).
 * Written by hand to avoid a dependency for ~40 lines of logic.
 */
function parseCsv(input) {
  const text = String(input).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } // escaped quote
        else inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += ch;
    }
  }
  if (inQuotes) throw ApiError.badRequest('Malformed CSV: a quoted field is never closed');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }

  // Drop completely blank lines.
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/**
 * Serialize rows to CSV text. Two protections:
 *  - quoting: fields with commas, quotes or newlines are wrapped in "" (quotes doubled);
 *  - formula injection: a text cell starting with = + - @ (or tab/CR) would be run as a formula
 *    by Excel/Sheets, so it is prefixed with an apostrophe. Numbers are written as-is.
 */
function csvCell(value) {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'number' ? String(value) : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(columns, rows) {
  const lines = [columns.map(csvCell).join(',')];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c])).join(','));
  return `${lines.join('\r\n')}\r\n`;
}

module.exports = { parseCsv, toCsv, csvCell };
