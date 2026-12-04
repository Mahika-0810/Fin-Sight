'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

/** HTTP tests for /api/budgets and /api/goals with the database mocked. Focus: ownership and edge cases. */
// Recurring generation hits the database; it has its own tests (recurringApi.test.js).
jest.mock('../middleware/syncRecurring', () => ({ syncRecurring: (req, res, next) => next() }));

jest.mock('../middleware/auth', () => ({
  protect: (req, res, next) => {
    req.user = { _id: req.headers['x-test-user'] || 'user-A' };
    next();
  },
}));

jest.mock('../models/Budget', () => {
  const chain = { sort: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue([]) };
  return {
    __chain: chain,
    find: jest.fn(() => chain),
    create: jest.fn(async (d) => ({ ...d, _id: 'b1' })),
    findOne: jest.fn().mockResolvedValue(null),
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 0 }),
    insertMany: jest.fn(async (d) => d),
  };
});
jest.mock('../models/Transaction', () => ({ aggregate: jest.fn().mockResolvedValue([]) }));
jest.mock('../models/SavingsGoal', () => ({
  find: jest.fn(() => ({ sort: async () => [] })),
  create: jest.fn(async (d) => ({ ...d, _id: 'g1' })),
  findOne: jest.fn().mockResolvedValue(null),
  deleteOne: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  findOneAndUpdate: jest.fn().mockResolvedValue(null),
  exists: jest.fn().mockResolvedValue(null),
}));

const request = require('supertest');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const SavingsGoal = require('../models/SavingsGoal');
const app = require('../app');

const ID = '64b7f0c2a1b2c3d4e5f60718';

beforeEach(() => {
  jest.clearAllMocks();
  Budget.__chain.lean.mockResolvedValue([]);
  Budget.findOne.mockResolvedValue(null);
  Budget.deleteOne.mockResolvedValue({ deletedCount: 0 });
  Transaction.aggregate.mockResolvedValue([]);
  SavingsGoal.findOne.mockResolvedValue(null);
  SavingsGoal.deleteOne.mockResolvedValue({ deletedCount: 0 });
  SavingsGoal.findOneAndUpdate.mockResolvedValue(null);
  SavingsGoal.exists.mockResolvedValue(null);
});

describe('GET /api/budgets', () => {
  it('computes usage from this month\'s expenses, scoped to the user', async () => {
    Budget.__chain.lean.mockResolvedValue([{ _id: 'b1', category: 'Dining', limit: 1000 }, { _id: 'b2', category: 'Rent', limit: 500 }]);
    Transaction.aggregate.mockResolvedValue([{ _id: 'Dining', total: 900 }, { _id: 'Rent', total: 600 }]);

    const res = await request(app).get('/api/budgets?month=2026-11').set('x-test-user', 'user-B');
    expect(res.status).toBe(200);
    expect(Budget.find.mock.calls[0][0]).toEqual({ userId: 'user-B', month: '2026-11' });
    expect(Transaction.aggregate.mock.calls[0][0][0].$match).toMatchObject({ userId: 'user-B', type: 'expense' });

    const byCat = Object.fromEntries(res.body.items.map((i) => [i.category, i]));
    expect(byCat.Dining).toMatchObject({ spent: 900, percent: 90, status: 'warning', remaining: 100 });
    expect(byCat.Rent).toMatchObject({ status: 'over', remaining: -100 });
    expect(res.body.summary).toMatchObject({ totalLimit: 1500, totalSpent: 1500, overCount: 1, warningCount: 1 });
  });

  it('rejects a malformed month', async () => {
    expect((await request(app).get('/api/budgets?month=2026-13')).status).toBe(400);
  });
});

describe('budget writes', () => {
  const body = { month: '2026-11', category: 'Dining', limit: 4000 };

  it('creates with the owner taken from the session', async () => {
    const res = await request(app).post('/api/budgets').send({ ...body, userId: 'user-B' });
    expect(res.status).toBe(201);
    expect(Budget.create.mock.calls[0][0]).toMatchObject({ userId: 'user-A', category: 'Dining', limit: 4000 });
  });

  it('answers a duplicate category/month with a readable 409', async () => {
    Budget.create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 11000 }));
    const res = await request(app).post('/api/budgets').send(body);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already have a Dining budget for 2026-11/);
  });

  it('updates and deletes only the owner\'s budget', async () => {
    expect((await request(app).patch(`/api/budgets/${ID}`).send({ limit: 5 })).status).toBe(404);
    expect(Budget.findOne).toHaveBeenCalledWith({ _id: ID, userId: 'user-A' });
    expect((await request(app).delete(`/api/budgets/${ID}`).set('x-test-user', 'user-B')).status).toBe(404);
    expect(Budget.deleteOne).toHaveBeenCalledWith({ _id: ID, userId: 'user-B' });
  });
});

describe('POST /api/budgets/copy', () => {
  it('copies only categories missing in the target month', async () => {
    Budget.__chain.lean
      .mockResolvedValueOnce([{ category: 'Dining', limit: 100 }, { category: 'Rent', limit: 200 }]) // source
      .mockResolvedValueOnce([{ category: 'Rent' }]); // already in target
    const res = await request(app).post('/api/budgets/copy').send({ fromMonth: '2026-10', toMonth: '2026-11' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ created: 1, skipped: 1 });
    expect(Budget.insertMany.mock.calls[0][0]).toEqual([{ userId: 'user-A', month: '2026-11', category: 'Dining', limit: 100 }]);
  });

  it('refuses when there is nothing to copy', async () => {
    const res = await request(app).post('/api/budgets/copy').send({ fromMonth: '2026-10', toMonth: '2026-11' });
    expect(res.status).toBe(400);
    expect(Budget.insertMany).not.toHaveBeenCalled();
  });
});

describe('savings goals', () => {
  it('creates a goal for the session user', async () => {
    const res = await request(app).post('/api/goals').send({ name: 'Laptop', targetAmount: 80000, deadline: '2027-03-01' });
    expect(res.status).toBe(201);
    const arg = SavingsGoal.create.mock.calls[0][0];
    expect(arg).toMatchObject({ userId: 'user-A', name: 'Laptop', currentAmount: 0 });
    expect(arg.deadline.toISOString()).toBe('2027-03-01T00:00:00.000Z');
  });

  it('contribute is one atomic, owner-scoped update', async () => {
    SavingsGoal.findOneAndUpdate.mockResolvedValue({ _id: ID, currentAmount: 1500 });
    const res = await request(app).post(`/api/goals/${ID}/contribute`).send({ amount: 500 });
    expect(res.status).toBe(200);
    const [filter, update, opts] = SavingsGoal.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({ _id: ID, userId: 'user-A' });
    expect(JSON.stringify(update)).toMatch(/\$round/);
    expect(opts).toEqual({ new: true });
  });

  it('a withdrawal adds a "must have enough saved" condition to the filter', async () => {
    await request(app).post(`/api/goals/${ID}/contribute`).send({ amount: -300 });
    expect(SavingsGoal.findOneAndUpdate.mock.calls[0][0].currentAmount).toEqual({ $gte: 300 });
  });

  it('over-withdrawing is a 400, a stranger\'s goal is a 404', async () => {
    SavingsGoal.exists.mockResolvedValueOnce({ _id: ID }); // exists and is yours, but update was refused
    const tooMuch = await request(app).post(`/api/goals/${ID}/contribute`).send({ amount: -999999 });
    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body.details.amount).toMatch(/cannot withdraw more/);

    const stranger = await request(app).post(`/api/goals/${ID}/contribute`).set('x-test-user', 'user-B').send({ amount: 10 });
    expect(stranger.status).toBe(404);
    expect(SavingsGoal.exists).toHaveBeenLastCalledWith({ _id: ID, userId: 'user-B' });
  });

  it('delete and update are owner-scoped', async () => {
    expect((await request(app).delete(`/api/goals/${ID}`)).status).toBe(404);
    expect(SavingsGoal.deleteOne).toHaveBeenCalledWith({ _id: ID, userId: 'user-A' });
    expect((await request(app).patch(`/api/goals/${ID}`).send({ name: 'Trip' })).status).toBe(404);
    expect(SavingsGoal.findOne).toHaveBeenCalledWith({ _id: ID, userId: 'user-A' });
  });
});
