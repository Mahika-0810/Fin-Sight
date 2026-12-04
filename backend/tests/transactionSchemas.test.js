'use strict';
const {
  createTransactionSchema, updateTransactionSchema, listQuerySchema, importSchema,
} = require('../validators/transactionSchemas');

const ok = { type: 'expense', amount: 250.5, date: '2026-11-20' };
const errorFields = (schema, input) => {
  const r = schema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('createTransactionSchema', () => {
  it('accepts a minimal expense and defaults the description', () => {
    const r = createTransactionSchema.safeParse(ok);
    expect(r.success).toBe(true);
    expect(r.data.description).toBe('');
    expect(r.data.category).toBeUndefined(); // categorizer decides later
  });
  it('rejects bad amounts', () => {
    for (const amount of [0, -5, 10.123, '50', null, 1e12]) {
      expect(errorFields(createTransactionSchema, { ...ok, amount })).toContain('amount');
    }
  });
  it('accepts 19.99 despite floating point', () => {
    expect(createTransactionSchema.safeParse({ ...ok, amount: 19.99 }).success).toBe(true);
  });
  it('rejects impossible and badly formatted dates', () => {
    for (const date of ['2026-02-30', '20/11/2026', '2026-1-5', '', undefined]) {
      expect(errorFields(createTransactionSchema, { ...ok, date })).toContain('date');
    }
  });
  it('rejects unknown type and category, and long descriptions', () => {
    expect(errorFields(createTransactionSchema, { ...ok, type: 'transfer' })).toContain('type');
    expect(errorFields(createTransactionSchema, { ...ok, category: 'Spaceships' })).toContain('category');
    expect(errorFields(createTransactionSchema, { ...ok, description: 'x'.repeat(201) })).toContain('description');
  });
  it('strips fields the client must not control', () => {
    const r = createTransactionSchema.safeParse({ ...ok, userId: 'attacker', importHash: 'x', categorySource: 'ml' });
    expect(r.data.userId).toBeUndefined();
    expect(r.data.importHash).toBeUndefined();
    expect(r.data.categorySource).toBeUndefined();
  });
});

describe('updateTransactionSchema', () => {
  it('requires at least one field', () => {
    expect(updateTransactionSchema.safeParse({}).success).toBe(false);
    expect(updateTransactionSchema.safeParse({ amount: 5 }).success).toBe(true);
  });
});

describe('listQuerySchema', () => {
  it('applies defaults and coerces numbers from the query string', () => {
    const r = listQuerySchema.parse({ page: '2', limit: '25' });
    expect(r).toMatchObject({ page: 2, limit: 25, sort: 'date_desc' });
    expect(listQuerySchema.parse({}).limit).toBe(10);
  });
  it('caps page size and rejects nonsense', () => {
    expect(listQuerySchema.safeParse({ limit: '1000' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ sort: 'random' }).success).toBe(false);
  });
  it('rejects an inverted date range', () => {
    expect(listQuerySchema.safeParse({ from: '2026-11-30', to: '2026-11-01' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ from: '2026-11-01', to: '2026-11-30' }).success).toBe(true);
  });
  it('rejects operator-injection style values for string filters', () => {
    // e.g. ?type[$ne]=x arrives as an object, not a string
    expect(listQuerySchema.safeParse({ type: { $ne: 'x' } }).success).toBe(false);
    expect(listQuerySchema.safeParse({ search: { $regex: '.*' } }).success).toBe(false);
  });
});

describe('importSchema', () => {
  it('requires csv text and defaults dryRun to false', () => {
    expect(importSchema.safeParse({}).success).toBe(false);
    expect(importSchema.parse({ csv: 'a,b' }).dryRun).toBe(false);
  });
});
