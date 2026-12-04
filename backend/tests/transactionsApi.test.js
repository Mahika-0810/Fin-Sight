'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

/**
 * HTTP-level tests for /api/transactions with the database mocked.
 * The point is to prove OWNERSHIP: every query carries the authenticated user's id,
 * and a client can never choose or override it. The mocked `protect` takes the user id
 * from the `x-test-user` header, so we can act as different users.
 */
// Recurring generation hits the database; it has its own tests (recurringApi.test.js).
jest.mock('../middleware/syncRecurring', () => ({ syncRecurring: (req, res, next) => next() }));

jest.mock('../middleware/auth', () => ({
  protect: (req, res, next) => {
    req.user = { _id: req.headers['x-test-user'] || 'user-A' };
    next();
  },
}));

jest.mock('../models/Transaction', () => {
  const chain = {
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue([]),
  };
  return {
    __chain: chain,
    find: jest.fn(() => chain),
    countDocuments: jest.fn().mockResolvedValue(0),
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn(async (d) => ({ ...d, _id: 't1' })),
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 0 }),
    insertMany: jest.fn(async (docs) => docs),
  };
});

const request = require('supertest');
const Transaction = require('../models/Transaction');
const app = require('../app');

beforeEach(() => {
  jest.clearAllMocks();
  Transaction.findOne.mockResolvedValue(null);
  Transaction.deleteOne.mockResolvedValue({ deletedCount: 0 });
  Transaction.__chain.lean.mockResolvedValue([]);
});

describe('listing', () => {
  it('filters by the authenticated user and paginates', async () => {
    Transaction.countDocuments.mockResolvedValue(25);
    const res = await request(app).get('/api/transactions?page=2&limit=10&type=expense');
    expect(res.status).toBe(200);
    expect(Transaction.find.mock.calls[0][0]).toMatchObject({ userId: 'user-A', type: 'expense' });
    expect(Transaction.__chain.skip).toHaveBeenCalledWith(10);
    expect(Transaction.__chain.limit).toHaveBeenCalledWith(10);
    expect(res.body.pagination).toEqual({ page: 2, limit: 10, total: 25, totalPages: 3 });
  });

  it('uses a different userId when a different user is logged in', async () => {
    await request(app).get('/api/transactions').set('x-test-user', 'user-B');
    expect(Transaction.find.mock.calls[0][0].userId).toBe('user-B');
    expect(Transaction.countDocuments.mock.calls[0][0].userId).toBe('user-B');
  });

  it('ignores a userId passed in the query string', async () => {
    await request(app).get('/api/transactions?userId=user-B');
    expect(Transaction.find.mock.calls[0][0].userId).toBe('user-A');
  });

  it('escapes regex characters in search text', async () => {
    await request(app).get('/api/transactions?search=' + encodeURIComponent('.*'));
    const rx = Transaction.find.mock.calls[0][0].$or[0].description;
    expect(rx.test('anything at all')).toBe(false); // ".*" is literal, not a wildcard
    expect(rx.test('cost .* literal')).toBe(true);
  });

  it('rejects an oversized page limit', async () => {
    expect((await request(app).get('/api/transactions?limit=1000')).status).toBe(400);
  });
});

describe('creating', () => {
  const body = { type: 'expense', amount: 450, date: '2026-11-20', description: 'Swiggy dinner' };

  it('stamps the owner from the session, ignoring any userId in the body', async () => {
    const res = await request(app).post('/api/transactions').send({ ...body, userId: 'user-B' });
    expect(res.status).toBe(201);
    expect(Transaction.create.mock.calls[0][0].userId).toBe('user-A');
  });

  it('auto-categorizes when no category is given and records how', async () => {
    await request(app).post('/api/transactions').send(body);
    expect(Transaction.create.mock.calls[0][0]).toMatchObject({ category: 'Dining', categorySource: 'rule' });
  });

  it('keeps a user-chosen category as source "user"', async () => {
    await request(app).post('/api/transactions').send({ ...body, category: 'Shopping' });
    expect(Transaction.create.mock.calls[0][0]).toMatchObject({ category: 'Shopping', categorySource: 'user' });
  });

  it('returns field errors for bad input and never touches the database', async () => {
    const res = await request(app).post('/api/transactions').send({ type: 'expense', amount: -1, date: '2026-02-30' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.details)).toEqual(expect.arrayContaining(['amount', 'date']));
    expect(Transaction.create).not.toHaveBeenCalled();
  });
});

describe('reading, updating, deleting someone else\'s data', () => {
  it('GET looks up by id AND owner, and 404s when not found', async () => {
    const res = await request(app).get('/api/transactions/64b7f0c2a1b2c3d4e5f60718');
    expect(res.status).toBe(404);
    expect(Transaction.findOne).toHaveBeenCalledWith({ _id: '64b7f0c2a1b2c3d4e5f60718', userId: 'user-A' });
  });

  it('PATCH looks up by id AND owner', async () => {
    const res = await request(app).patch('/api/transactions/64b7f0c2a1b2c3d4e5f60718').send({ amount: 5 });
    expect(res.status).toBe(404);
    expect(Transaction.findOne.mock.calls[0][0].userId).toBe('user-A');
  });

  it('DELETE is scoped to the owner and 404s when nothing was deleted', async () => {
    const res = await request(app).delete('/api/transactions/64b7f0c2a1b2c3d4e5f60718').set('x-test-user', 'user-B');
    expect(res.status).toBe(404);
    expect(Transaction.deleteOne).toHaveBeenCalledWith({ _id: '64b7f0c2a1b2c3d4e5f60718', userId: 'user-B' });
  });

  it('DELETE succeeds when the owner deletes their own', async () => {
    Transaction.deleteOne.mockResolvedValue({ deletedCount: 1 });
    expect((await request(app).delete('/api/transactions/64b7f0c2a1b2c3d4e5f60718')).status).toBe(200);
  });

  it('PATCH re-categorizes when the type flips and the old category no longer fits', async () => {
    const doc = { category: 'Dining', description: 'Monthly salary', type: 'expense', save: jest.fn().mockResolvedValue() };
    Transaction.findOne.mockResolvedValue(doc);
    const res = await request(app).patch('/api/transactions/64b7f0c2a1b2c3d4e5f60718').send({ type: 'income' });
    expect(res.status).toBe(200);
    expect(doc.category).toBe('Salary');
    expect(doc.categorySource).toBe('rule');
    expect(doc.save).toHaveBeenCalled();
  });
});

describe('CSV import', () => {
  const csv = 'date,description,amount,type\n2026-11-01,Swiggy,300,expense\n2026-11-02,Salary,5000,income';

  it('dry run reports what would happen and writes nothing', async () => {
    const res = await request(app).post('/api/transactions/import').send({ csv, dryRun: true });
    expect(res.status).toBe(200);
    expect(res.body.summary).toMatchObject({ valid: 2, toImport: 2, duplicates: 0, invalid: 0, imported: 0 });
    expect(Transaction.insertMany).not.toHaveBeenCalled();
  });

  it('real import stamps the owner on every row', async () => {
    const res = await request(app).post('/api/transactions/import').send({ csv });
    expect(res.status).toBe(201);
    expect(res.body.summary.imported).toBe(2);
    const docs = Transaction.insertMany.mock.calls[0][0];
    expect(docs.every((d) => d.userId === 'user-A' && typeof d.importHash === 'string')).toBe(true);
  });

  it('detects rows the user already has', async () => {
    Transaction.__chain.lean.mockResolvedValue([
      { date: new Date('2026-11-01T00:00:00Z'), type: 'expense', amount: 300, description: 'swiggy' },
    ]);
    const res = await request(app).post('/api/transactions/import').send({ csv, dryRun: true });
    expect(res.body.summary).toMatchObject({ toImport: 1, duplicates: 1 });
  });

  it('answers a malformed file with a clear 400', async () => {
    const res = await request(app).post('/api/transactions/import').send({ csv: 'foo,bar\n1,2' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Missing required column/);
  });
});

describe('suggest-category', () => {
  it('returns a rule-based suggestion', async () => {
    const res = await request(app).post('/api/transactions/suggest-category').send({ description: 'Uber to airport', type: 'expense' });
    expect(res.body.suggestion).toMatchObject({ category: 'Transport', source: 'rule' });
  });
});


describe('export', () => {
  it('exports the logged-in user\'s rows as CSV with the same filters as the list', async () => {
    Transaction.countDocuments.mockResolvedValue(1);
    Transaction.__chain.lean.mockResolvedValue([{ date: new Date('2026-11-02T00:00:00Z'), type: 'expense', amount: 12.5, category: 'Dining', description: '=cmd' }]);
    const res = await request(app).get('/api/transactions/export?type=expense&from=2026-11-01').set('x-test-user', 'user-B');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="finsight-transactions-/);
    expect(res.headers['x-export-truncated']).toBe('false');
    expect(Transaction.find.mock.calls[0][0]).toMatchObject({ userId: 'user-B', type: 'expense' });
    expect(res.text).toContain("2026-11-02,expense,12.5,Dining,'=cmd");
  });

  it('supports JSON and reports truncation', async () => {
    Transaction.countDocuments.mockResolvedValue(10001);
    Transaction.__chain.lean.mockResolvedValue([]);
    const res = await request(app).get('/api/transactions/export?format=json');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, total: 10001, truncated: true, transactions: [] });
  });

  it('rejects bad filters and is not shadowed by /:id', async () => {
    expect((await request(app).get('/api/transactions/export?format=xml')).status).toBe(400);
    expect((await request(app).get('/api/transactions/export?from=2026-12-01&to=2026-11-01')).status).toBe(400);
    expect(Transaction.findOne).not.toHaveBeenCalled();
  });
});
