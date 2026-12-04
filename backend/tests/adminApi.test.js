'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

// protect is replaced: the x-test-role header chooses who is "logged in".
jest.mock('../middleware/auth', () => ({
  protect: (req, res, next) => {
    if (!req.headers.authorization) return res.status(401).json({ success: false, message: 'Authentication required' });
    req.user = { _id: req.headers['x-test-user'] || 'a'.repeat(24), role: req.headers['x-test-role'] || 'user' };
    next();
  },
}));

const mockTarget = { _id: 'b'.repeat(24), name: 'Bob', email: 'bob@x.co', role: 'user', save: jest.fn(async function save() { return this; }) };
jest.mock('../models/User', () => ({
  countDocuments: jest.fn(async () => 3),
  find: jest.fn(() => ({ sort: () => ({ skip: () => ({ limit: () => ({ select: () => ({ lean: async () => [{ name: 'Bob', email: 'bob@x.co', role: 'user' }] }) }) }) }) })),
  findById: jest.fn(() => ({ select: async () => mockTarget })),
}));
jest.mock('../models/Transaction', () => ({ estimatedDocumentCount: jest.fn(async () => 42) }));

const request = require('supertest');
const User = require('../models/User');
const app = require('../app');

const admin = { Authorization: 'Bearer x', 'x-test-role': 'admin' };
const asUser = { Authorization: 'Bearer x', 'x-test-role': 'user' };
const targetId = 'b'.repeat(24);

beforeEach(() => {
  jest.clearAllMocks();
  mockTarget.role = 'user';
  User.countDocuments.mockResolvedValue(3);
});

describe('access control', () => {
  it('401 without a token, 403 for a normal user, on every admin route', async () => {
    for (const [method, path] of [['get', '/api/admin/stats'], ['get', '/api/admin/users'], ['patch', `/api/admin/users/${targetId}/role`]]) {
      expect((await request(app)[method](path)).status).toBe(401);
      expect((await request(app)[method](path).set(asUser)).status).toBe(403);
    }
    expect(User.find).not.toHaveBeenCalled();
  });
});

describe('admin endpoints', () => {
  it('returns counts only', async () => {
    const res = await request(app).get('/api/admin/stats').set(admin);
    expect(res.status).toBe(200);
    expect(res.body.stats).toEqual({ users: 3, admins: 3, newUsers7d: 3, transactions: 42 });
  });

  it('lists users with pagination and no password data', async () => {
    const res = await request(app).get('/api/admin/users?page=1&limit=20').set(admin);
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toEqual({ name: 'Bob', email: 'bob@x.co', role: 'user' });
    expect(res.body.pagination).toMatchObject({ page: 1, total: 3 });
  });

  it('promotes a user', async () => {
    const res = await request(app).patch(`/api/admin/users/${targetId}/role`).set(admin).send({ role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: targetId, role: 'admin' });
    expect(mockTarget.save).toHaveBeenCalled();
  });

  it('refuses invalid roles and ids', async () => {
    expect((await request(app).patch(`/api/admin/users/${targetId}/role`).set(admin).send({ role: 'superuser' })).status).toBe(400);
    expect((await request(app).patch('/api/admin/users/nope/role').set(admin).send({ role: 'admin' })).status).toBe(400);
  });

  it('refuses to change your own role', async () => {
    const res = await request(app).patch(`/api/admin/users/${targetId}/role`).set(admin).set('x-test-user', targetId).send({ role: 'user' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/own role/);
  });

  it('refuses to demote the last admin', async () => {
    mockTarget.role = 'admin';
    User.countDocuments.mockResolvedValueOnce(0); // no OTHER admins
    const res = await request(app).patch(`/api/admin/users/${targetId}/role`).set(admin).send({ role: 'user' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/last admin/);
    expect(mockTarget.save).not.toHaveBeenCalled();
  });

  it('404s for an unknown user', async () => {
    User.findById.mockReturnValueOnce({ select: async () => null });
    expect((await request(app).patch(`/api/admin/users/${targetId}/role`).set(admin).send({ role: 'admin' })).status).toBe(404);
  });
});

describe('registration cannot set a role', () => {
  it('ignores a role field in the register body (schema drops unknown keys)', () => {
    const { registerSchema } = require('../validators/authSchemas');
    const parsed = registerSchema.parse({ name: 'Eve', email: 'eve@x.co', password: 'Passw0rd123', role: 'admin' });
    expect(parsed.role).toBeUndefined();
  });
});
