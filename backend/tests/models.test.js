'use strict';
process.env.NODE_ENV = 'test';

/**
 * These tests use validateSync(), which checks schema rules in memory.
 * No MongoDB connection is needed, so they run anywhere.
 */
const mongoose = require('mongoose');
const { User, Transaction, Budget, SavingsGoal, RecurringRule } = require('../models');

const uid = () => new mongoose.Types.ObjectId();
const errorsOf = (doc) => Object.keys(doc.validateSync()?.errors || {});

describe('User', () => {
  it('accepts a valid user and lowercases the email', () => {
    const u = new User({ name: 'Asha Rao', email: 'ASHA@Example.com', passwordHash: 'x' });
    expect(u.validateSync()).toBeUndefined();
    expect(u.email).toBe('asha@example.com');
  });
  it('rejects bad email, short name, missing hash', () => {
    const errs = errorsOf(new User({ name: 'A', email: 'nope' }));
    expect(errs).toEqual(expect.arrayContaining(['name', 'email', 'passwordHash']));
  });
  it('never serialises the password hash', () => {
    const u = new User({ name: 'Asha Rao', email: 'a@b.co', passwordHash: 'secret' });
    expect(u.toJSON().passwordHash).toBeUndefined();
  });
});

describe('User roles', () => {
  it('defaults to the user role and rejects unknown roles', () => {
    expect(new User({ name: 'Asha Rao', email: 'a@b.co', passwordHash: 'x' }).role).toBe('user');
    expect(errorsOf(new User({ name: 'Asha Rao', email: 'a@b.co', passwordHash: 'x', role: 'root' }))).toContain('role');
  });
  it('never serialises passwordChangedAt', () => {
    const u = new User({ name: 'Asha Rao', email: 'a@b.co', passwordHash: 'x', passwordChangedAt: new Date() });
    expect(u.toJSON().passwordChangedAt).toBeUndefined();
  });
});

describe('RecurringRule', () => {
  const valid = { userId: uid(), type: 'expense', amount: 18000, category: 'Rent', frequency: 'monthly', startDate: new Date('2026-01-01') };
  it('accepts a valid rule with sensible defaults', () => {
    const r = new RecurringRule(valid);
    expect(r.validateSync()).toBeUndefined();
    expect(r.active).toBe(true);
    expect(r.occurrenceIndex).toBe(0);
  });
  it('checks the category against the type and rejects bad frequency or amount', () => {
    expect(errorsOf(new RecurringRule({ ...valid, category: 'Salary' }))).toContain('category');
    expect(errorsOf(new RecurringRule({ ...valid, frequency: 'daily' }))).toContain('frequency');
    expect(errorsOf(new RecurringRule({ ...valid, amount: 0 }))).toContain('amount');
  });
});

describe('Transaction', () => {
  const base = { userId: uid(), type: 'expense', amount: 250.5, category: 'Dining', date: new Date() };

  it('accepts a valid expense', () => {
    expect(new Transaction(base).validateSync()).toBeUndefined();
  });
  it('requires an owner', () => {
    expect(errorsOf(new Transaction({ ...base, userId: undefined }))).toContain('userId');
  });
  it('rejects zero, negative and 3-decimal amounts', () => {
    expect(errorsOf(new Transaction({ ...base, amount: 0 }))).toContain('amount');
    expect(errorsOf(new Transaction({ ...base, amount: -5 }))).toContain('amount');
    expect(errorsOf(new Transaction({ ...base, amount: 10.123 }))).toContain('amount');
  });
  it('accepts 19.99 despite floating point error', () => {
    expect(new Transaction({ ...base, amount: 19.99 }).validateSync()).toBeUndefined();
  });
  it('validates category against the transaction type', () => {
    expect(errorsOf(new Transaction({ ...base, category: 'Salary' }))).toContain('category'); // income category on expense
    expect(new Transaction({ ...base, type: 'income', category: 'Salary' }).validateSync()).toBeUndefined();
    expect(errorsOf(new Transaction({ ...base, type: 'income', category: 'Dining' }))).toContain('category');
  });
  it('rejects an unknown type and overly long description', () => {
    expect(errorsOf(new Transaction({ ...base, type: 'transfer' }))).toContain('type');
    expect(errorsOf(new Transaction({ ...base, description: 'x'.repeat(201) }))).toContain('description');
  });
  it('limits ML confidence to 0..1', () => {
    expect(errorsOf(new Transaction({ ...base, categoryConfidence: 1.2 }))).toContain('categoryConfidence');
  });
  it('declares the duplicate-detection unique partial index', () => {
    const idx = Transaction.schema.indexes().find(([f]) => f.importHash);
    expect(idx[0]).toEqual({ userId: 1, importHash: 1 });
    expect(idx[1].unique).toBe(true);
    expect(idx[1].partialFilterExpression).toBeDefined();
  });
});

describe('Budget', () => {
  const base = { userId: uid(), month: '2026-11', category: 'Dining', limit: 4000 };
  it('accepts a valid budget', () => expect(new Budget(base).validateSync()).toBeUndefined());
  it('rejects bad month format, income category, and zero limit', () => {
    expect(errorsOf(new Budget({ ...base, month: '2026-13' }))).toContain('month');
    expect(errorsOf(new Budget({ ...base, month: 'Nov 2026' }))).toContain('month');
    expect(errorsOf(new Budget({ ...base, category: 'Salary' }))).toContain('category');
    expect(errorsOf(new Budget({ ...base, limit: 0 }))).toContain('limit');
  });
  it('has a unique index on user + month + category', () => {
    const idx = Budget.schema.indexes().find(([f]) => f.category && f.month);
    expect(idx[1].unique).toBe(true);
  });
});

describe('SavingsGoal', () => {
  it('computes progress and completion from stored numbers', () => {
    const g = new SavingsGoal({ userId: uid(), name: 'Laptop', targetAmount: 1000, currentAmount: 250 });
    expect(g.validateSync()).toBeUndefined();
    expect(g.progressPercent).toBe(25);
    expect(g.isCompleted).toBe(false);
    g.currentAmount = 1500;
    expect(g.progressPercent).toBe(100); // capped
    expect(g.isCompleted).toBe(true);
  });
  it('rejects non-positive target and negative savings', () => {
    const errs = errorsOf(new SavingsGoal({ userId: uid(), name: 'X1', targetAmount: 0, currentAmount: -1 }));
    expect(errs).toEqual(expect.arrayContaining(['targetAmount', 'currentAmount']));
  });
});

describe('timestamps', () => {
  it.each([User, Transaction, Budget, SavingsGoal, RecurringRule])(
    '%p schema has timestamps',
    (Model) => expect(Model.schema.options.timestamps).toBe(true)
  );
});
