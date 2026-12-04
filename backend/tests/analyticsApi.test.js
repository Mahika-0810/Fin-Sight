'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

// Recurring generation hits the database; it has its own tests (recurringApi.test.js).
jest.mock('../middleware/syncRecurring', () => ({ syncRecurring: (req, res, next) => next() }));

jest.mock('../middleware/auth', () => ({
  protect: (req, res, next) => {
    if (!req.headers.authorization) return res.status(401).json({ success: false, message: 'Authentication required' });
    req.user = { _id: req.headers['x-test-user'] || 'user-A', currency: 'INR' };
    next();
  },
}));
jest.mock('../models/Transaction', () => ({ aggregate: jest.fn() }));

const request = require('supertest');
const Transaction = require('../models/Transaction');
const app = require('../app');
const auth = { Authorization: 'Bearer x' };

beforeEach(() => {
  jest.clearAllMocks();
  Transaction.aggregate.mockResolvedValue([{ totals: [], categories: [], trend: [] }]);
});

describe('GET /api/analytics', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/analytics?from=2026-11-01&to=2026-11-10')).status).toBe(401);
  });

  it('scopes both period queries to the user and returns the comparison range', async () => {
    const res = await request(app).get('/api/analytics?from=2026-11-01&to=2026-11-10').set(auth).set('x-test-user', 'user-B');
    expect(res.status).toBe(200);
    expect(Transaction.aggregate).toHaveBeenCalledTimes(2);
    for (const [pipeline] of Transaction.aggregate.mock.calls) expect(pipeline[0].$match.userId).toBe('user-B');
    expect(res.body.range).toMatchObject({ from: '2026-11-01', to: '2026-11-10', days: 10, granularity: 'day' });
    expect(res.body.previousRange).toEqual({ from: '2026-10-22', to: '2026-10-31' });
  });

  it('validates the range', async () => {
    for (const q of ['', '?from=2026-11-01', '?from=2026-11-10&to=2026-11-01', '?from=2026-02-30&to=2026-03-01', '?from=2000-01-01&to=2026-01-01', '?from[$gt]=1&to=2026-01-01']) {
      expect((await request(app).get(`/api/analytics${q}`).set(auth)).status).toBe(400);
    }
  });
});
