'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

/**
 * Checks the wiring: auth required, input validated, and every database query
 * carries the logged-in user's id. The numbers themselves are tested in dashboardService.test.js.
 */
// Recurring generation hits the database; it has its own tests (recurringApi.test.js).
jest.mock('../middleware/syncRecurring', () => ({ syncRecurring: (req, res, next) => next() }));

jest.mock('../middleware/auth', () => ({
  protect: (req, res, next) => {
    if (!req.headers.authorization) return res.status(401).json({ success: false, message: 'Authentication required' });
    req.user = { _id: req.headers['x-test-user'] || 'user-A', currency: 'INR' };
    next();
  },
}));

jest.mock('../models/Transaction', () => ({
  aggregate: jest.fn(),
  find: jest.fn(() => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) })),
}));
jest.mock('../models/Budget', () => ({ find: jest.fn(() => ({ lean: async () => [] })) }));

const request = require('supertest');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const app = require('../app');

const auth = { Authorization: 'Bearer x' };

beforeEach(() => {
  jest.clearAllMocks();
  Transaction.aggregate
    .mockResolvedValueOnce([
      { _id: { month: '2026-11', type: 'income' }, total: 1000 },
      { _id: { month: '2026-11', type: 'expense' }, total: 400 },
    ])
    .mockResolvedValueOnce([{ _id: { month: '2026-11', category: 'Dining' }, total: 400 }]);
});

describe('GET /api/dashboard', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
    expect(Transaction.aggregate).not.toHaveBeenCalled();
  });

  it('returns computed figures from the aggregated rows', async () => {
    const res = await request(app).get('/api/dashboard').set(auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, hasData: true, month: '2026-11' });
    expect(res.body.current).toMatchObject({ income: 1000, expenses: 400, balance: 600, savingsRate: 60 });
    expect(res.body.categories[0]).toMatchObject({ category: 'Dining', total: 400 });
  });

  it('scopes every pipeline, query and budget lookup to the logged-in user', async () => {
    await request(app).get('/api/dashboard?month=2026-11').set(auth).set('x-test-user', 'user-B');
    for (const [pipeline] of Transaction.aggregate.mock.calls) {
      expect(pipeline[0]).toEqual({ $match: expect.objectContaining({ userId: 'user-B' }) });
    }
    expect(Transaction.aggregate).toHaveBeenCalledTimes(2);
    expect(Budget.find.mock.calls[0][0]).toMatchObject({ userId: 'user-B', month: '2026-11' });
    expect(Transaction.find.mock.calls[0][0]).toEqual({ userId: 'user-B' });
  });

  it('cannot be pointed at another user through the query string', async () => {
    await request(app).get('/api/dashboard?userId=user-B').set(auth);
    expect(Transaction.aggregate.mock.calls[0][0][0].$match.userId).toBe('user-A');
  });

  it('rejects a malformed month before touching the database', async () => {
    for (const bad of ['2026-13', 'Nov-2026', '2026-1']) {
      expect((await request(app).get(`/api/dashboard?month=${bad}`).set(auth)).status).toBe(400);
    }
    expect(Transaction.aggregate).not.toHaveBeenCalled();
  });

  it('works for a user with no transactions', async () => {
    Transaction.aggregate.mockReset();
    Transaction.aggregate.mockResolvedValue([]);
    const res = await request(app).get('/api/dashboard').set(auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ hasData: false, insights: [], categories: [] });
  });
});
