'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

jest.mock('../middleware/auth', () => ({
  protect: (req, res, next) => {
    if (!req.headers.authorization) return res.status(401).json({ success: false, message: 'Authentication required' });
    req.user = { _id: req.headers['x-test-user'] || 'user-A' };
    next();
  },
}));

const mockLean = (v) => ({ lean: async () => v, sort() { return this; } });
jest.mock('../models/RecurringRule', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  countDocuments: jest.fn(),
  deleteOne: jest.fn(),
  updateOne: jest.fn(async () => ({})),
}));
jest.mock('../models/Transaction', () => ({ insertMany: jest.fn(async (docs) => docs) }));

const request = require('supertest');
const RecurringRule = require('../models/RecurringRule');
const Transaction = require('../models/Transaction');
const { materializeDue } = require('../services/recurringService');
const { syncRecurring } = require('../middleware/syncRecurring');
const app = require('../app');

const auth = { Authorization: 'Bearer x' };
const goodId = 'c'.repeat(24);
const rule = (over = {}) => ({
  _id: 'r1', userId: 'user-A', type: 'expense', amount: 18000, category: 'Rent', description: 'Rent',
  frequency: 'monthly', startDate: new Date('2026-09-01T00:00:00Z'), occurrenceIndex: 0, active: true, ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  RecurringRule.find.mockReturnValue(mockLean([]));
  RecurringRule.countDocuments.mockResolvedValue(0);
});

describe('materializeDue', () => {
  it('creates one transaction per due occurrence, tagged and hashed, scoped to the user', async () => {
    RecurringRule.find.mockReturnValue(mockLean([rule()]));
    const n = await materializeDue('user-A', new Date('2026-11-10T00:00:00Z'));
    expect(n).toBe(3); // Sep 1, Oct 1, Nov 1
    const query = RecurringRule.find.mock.calls[0][0];
    expect(query).toMatchObject({ userId: 'user-A', active: true });
    const docs = Transaction.insertMany.mock.calls[0][0];
    expect(docs.map((d) => d.date.toISOString().slice(0, 10))).toEqual(['2026-09-01', '2026-10-01', '2026-11-01']);
    expect(docs[0]).toMatchObject({ userId: 'user-A', type: 'expense', amount: 18000, category: 'Rent', recurringId: 'r1' });
    expect(new Set(docs.map((d) => d.importHash)).size).toBe(3);
    expect(Transaction.insertMany.mock.calls[0][1]).toEqual({ ordered: false });
  });

  it('advances the rule with a compare-and-set on the old index', async () => {
    RecurringRule.find.mockReturnValue(mockLean([rule()]));
    await materializeDue('user-A', new Date('2026-11-10T00:00:00Z'));
    const [filter, update] = RecurringRule.updateOne.mock.calls[0];
    expect(filter).toMatchObject({ _id: 'r1', userId: 'user-A', occurrenceIndex: 0 });
    expect(update.$set.occurrenceIndex).toBe(3);
    expect(update.$set.nextDate.toISOString().slice(0, 10)).toBe('2026-12-01');
  });

  it('does nothing when nothing is due', async () => {
    expect(await materializeDue('user-A', new Date('2026-11-10T00:00:00Z'))).toBe(0);
    expect(Transaction.insertMany).not.toHaveBeenCalled();
    expect(RecurringRule.updateOne).not.toHaveBeenCalled();
  });

  it('is safe when a racing request already inserted the same occurrences', async () => {
    RecurringRule.find.mockReturnValue(mockLean([rule()]));
    Transaction.insertMany.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 11000, writeErrors: [{}], result: { insertedCount: 0 } }));
    expect(await materializeDue('user-A', new Date('2026-11-10T00:00:00Z'))).toBe(0);
    expect(RecurringRule.updateOne).toHaveBeenCalled(); // still advances
  });

  it('unsets nextDate when the rule has ended', async () => {
    RecurringRule.find.mockReturnValue(mockLean([rule({ endDate: new Date('2026-10-15T00:00:00Z') })]));
    await materializeDue('user-A', new Date('2026-12-01T00:00:00Z'));
    expect(RecurringRule.updateOne.mock.calls[0][1].$unset).toEqual({ nextDate: '' });
  });
});

describe('syncRecurring middleware', () => {
  it('never blocks the request, even if generation fails', async () => {
    RecurringRule.find.mockImplementation(() => { throw new Error('db down'); });
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const next = jest.fn();
    await syncRecurring({ user: { _id: 'u' } }, {}, next);
    expect(next).toHaveBeenCalledWith();
    spy.mockRestore();
  });
});

describe('HTTP API', () => {
  const body = { type: 'expense', amount: 18000, category: 'Rent', description: 'Rent', frequency: 'monthly', startDate: new Date().toISOString().slice(0, 10) };

  it('requires authentication', async () => {
    expect((await request(app).get('/api/recurring')).status).toBe(401);
  });

  it('validates input', async () => {
    const bad = [
      { ...body, frequency: 'daily' },
      { ...body, amount: -5 },
      { ...body, category: 'Salary' },                 // income category on an expense
      { ...body, startDate: '1999-01-01' },            // too far back: would backfill hundreds
      { ...body, endDate: '2000-01-01' },
      { ...body, userId: 'someone-else', amount: '5' },
    ];
    for (const b of bad) expect((await request(app).post('/api/recurring').set(auth).send(b)).status).toBe(400);
    expect(RecurringRule.create).not.toHaveBeenCalled();
  });

  it('creates a rule owned by the caller, ignoring any userId in the body', async () => {
    RecurringRule.create.mockResolvedValue({ _id: goodId });
    RecurringRule.findById.mockReturnValue(mockLean({ _id: goodId, ...body }));
    const res = await request(app).post('/api/recurring').set(auth).set('x-test-user', 'user-B').send({ ...body, userId: 'user-A' });
    expect(res.status).toBe(201);
    expect(RecurringRule.create.mock.calls[0][0].userId).toBe('user-B');
  });

  it('enforces the per-user rule limit', async () => {
    RecurringRule.countDocuments.mockResolvedValue(50);
    const res = await request(app).post('/api/recurring').set(auth).send(body);
    expect(res.status).toBe(400);
    expect(RecurringRule.create).not.toHaveBeenCalled();
  });

  it("404s on someone else's rule for update and delete", async () => {
    RecurringRule.findOne.mockResolvedValue(null);
    RecurringRule.deleteOne.mockResolvedValue({ deletedCount: 0 });
    expect((await request(app).patch(`/api/recurring/${goodId}`).set(auth).set('x-test-user', 'user-B').send({ amount: 5 })).status).toBe(404);
    expect(RecurringRule.findOne.mock.calls[0][0]).toMatchObject({ _id: goodId, userId: 'user-B' });
    expect((await request(app).delete(`/api/recurring/${goodId}`).set(auth).set('x-test-user', 'user-B')).status).toBe(404);
    expect(RecurringRule.deleteOne.mock.calls[0][0]).toMatchObject({ _id: goodId, userId: 'user-B' });
  });

  it('rejects empty updates and bad ids', async () => {
    expect((await request(app).patch(`/api/recurring/${goodId}`).set(auth).send({})).status).toBe(400);
    expect((await request(app).patch('/api/recurring/nope').set(auth).send({ amount: 5 })).status).toBe(400);
  });
});
