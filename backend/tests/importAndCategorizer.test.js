'use strict';
const { categorize } = require('../services/categorizer');
const { parseCsv } = require('../utils/csv');
const { parseTransactionsCsv, planImport, baseKey, parseDate, parseAmount } = require('../services/csvImportService');

describe('categorize', () => {
  it.each([
    ['Swiggy order #4411', 'expense', 'Dining'],
    ['UBER TRIP', 'expense', 'Transport'],
    ['BigBasket groceries', 'expense', 'Groceries'],
    ['Netflix subscription', 'expense', 'Entertainment'],
    ['Monthly salary', 'income', 'Salary'],
    ['Freelance invoice 22', 'income', 'Freelance'],
  ])('%s (%s) -> %s', (desc, type, expected) => {
    expect(categorize(desc, type).category).toBe(expected);
  });

  it('matches whole words only', () => {
    expect(categorize('Coca cola', 'expense').category).toBe('Other'); // "ola" inside "cola"
    expect(categorize('Public library', 'expense').category).toBe('Other'); // "lic" inside "public"
  });

  it('falls back to Other with low confidence', () => {
    const r = categorize('XYZ 123', 'expense');
    expect(r).toMatchObject({ category: 'Other', matched: false });
    expect(r.confidence).toBeLessThan(0.5);
  });

  it('uses income rules for income and gives more confidence for more hits', () => {
    expect(categorize('uber', 'income').category).toBe('Other');
    expect(categorize('swiggy dinner restaurant', 'expense').confidence).toBeGreaterThan(categorize('swiggy', 'expense').confidence);
  });

  it('handles empty input', () => {
    expect(categorize('', 'expense').category).toBe('Other');
    expect(categorize(undefined).category).toBe('Other');
  });
});

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, embedded commas and newlines', () => {
    const rows = parseCsv('a,b\n"x, y","say ""hi"""\n"multi\nline",z\n');
    expect(rows).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['multi\nline', 'z']]);
  });
  it('handles CRLF, BOM and blank lines', () => {
    expect(parseCsv('﻿a,b\r\n1,2\r\n\r\n3,4')).toEqual([['a', 'b'], ['1', '2'], ['3', '4']]);
  });
  it('rejects an unclosed quote', () => {
    expect(() => parseCsv('a,b\n"oops,1')).toThrow(/never closed/);
  });
});

describe('parseDate / parseAmount', () => {
  it('parses supported formats and rejects impossible dates', () => {
    expect(parseDate('2026-03-05')).toBe('2026-03-05');
    expect(parseDate('05/03/2026')).toBe('2026-03-05'); // day first
    expect(parseDate('5-3-2026')).toBe('2026-03-05');
    expect(parseDate('2026-02-30')).toBeNull();
    expect(parseDate('31/04/2026')).toBeNull();
    expect(parseDate('hello')).toBeNull();
  });
  it('parses currency formats', () => {
    expect(parseAmount('₹1,200.50')).toBe(1200.5);
    expect(parseAmount('Rs. 300')).toBe(300);
    expect(parseAmount('-45.5')).toBe(-45.5);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
});

describe('parseTransactionsCsv', () => {
  it('reads a typed CSV, normalising headers and categorizing missing categories', () => {
    const csv = 'Date,Narration,Amount,Type,Category\n2026-11-01,Swiggy dinner,450,expense,\n2026-11-02,Salary,65000,credit,\n2026-11-03,Misc,100,expense,Shopping';
    const { rows, invalid } = parseTransactionsCsv(csv);
    expect(invalid).toEqual([]);
    expect(rows.map((r) => [r.type, r.category, r.categorySource])).toEqual([
      ['expense', 'Dining', 'rule'],
      ['income', 'Salary', 'rule'],
      ['expense', 'Shopping', 'user'],
    ]);
  });

  it('infers type from sign when there is no type column', () => {
    const { rows } = parseTransactionsCsv('date,description,amount\n2026-11-01,Uber,-250\n2026-11-02,Refund,100');
    expect(rows.map((r) => [r.type, r.amount])).toEqual([['expense', 250], ['income', 100]]);
  });

  it('reports every invalid row with its line number and keeps the good rows', () => {
    const csv = 'date,description,amount,type\n2026-13-01,Bad date,10,expense\n2026-11-01,,10,expense\n2026-11-01,Zero,0,expense\n2026-11-01,Odd,10,transfer\n2026-11-01,Fine,10,expense';
    const { rows, invalid } = parseTransactionsCsv(csv);
    expect(rows).toHaveLength(1);
    expect(invalid.map((i) => i.line)).toEqual([2, 3, 4, 5]);
    expect(invalid[0].errors[0]).toMatch(/date/i);
  });

  it('rejects unknown categories rather than guessing', () => {
    const { invalid } = parseTransactionsCsv('date,description,amount,type,category\n2026-11-01,x,10,expense,Spaceships');
    expect(invalid[0].errors[0]).toMatch(/Unknown expense category/);
  });

  it('throws helpful errors for unusable files', () => {
    expect(() => parseTransactionsCsv('date,description\n2026-11-01,x')).toThrow(/Missing required column.*amount/);
    expect(() => parseTransactionsCsv('date,description,amount')).toThrow(/header row and at least one data row/);
  });
});

describe('planImport duplicate detection', () => {
  const { rows } = parseTransactionsCsv(
    'date,description,amount,type\n2026-11-01,Coffee,100,expense\n2026-11-01,Coffee,100,expense\n2026-11-02,Lunch,300,expense'
  );

  it('keeps legitimate repeats inside one file when the database is empty', () => {
    const { fresh, duplicates } = planImport(rows, new Map());
    expect(fresh).toHaveLength(3);
    expect(duplicates).toHaveLength(0);
    expect(new Set(fresh.map((r) => r.importHash)).size).toBe(3); // distinct hashes per occurrence
  });

  it('flags a full re-import as duplicates', () => {
    const existing = new Map([[baseKey(rows[0]), 2], [baseKey(rows[2]), 1]]);
    const { fresh, duplicates } = planImport(rows, existing);
    expect(fresh).toHaveLength(0);
    expect(duplicates).toHaveLength(3);
  });

  it('imports only the extra occurrence when the database has one of two identical rows', () => {
    const { fresh, duplicates } = planImport(rows, new Map([[baseKey(rows[0]), 1]]));
    expect(duplicates).toHaveLength(1);
    expect(fresh).toHaveLength(2);
  });

  it('is stable: the same file always yields the same hashes', () => {
    const a = planImport(rows, new Map()).fresh.map((r) => r.importHash);
    const b = planImport(rows, new Map()).fresh.map((r) => r.importHash);
    expect(a).toEqual(b);
  });

  it('treats case and spacing differences in the description as the same transaction', () => {
    const a = baseKey({ date: '2026-11-01', type: 'expense', amount: 5, description: 'Cafe  Coffee' });
    const b = baseKey({ date: '2026-11-01', type: 'expense', amount: 5, description: 'cafe coffee ' });
    expect(a).toBe(b);
  });
});
