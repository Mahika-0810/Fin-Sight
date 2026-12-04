'use strict';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
process.env.CLIENT_ORIGIN = 'https://app.example.com , https://other.example.com/';

const request = require('supertest');
const app = require('../app');
const { env, assertRequiredEnv } = require('../config/env');
const { errorHandler } = require('../middleware/errorHandler');

describe('security headers and CORS', () => {
  it('sets helmet headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('trims configured origins and allows only listed ones', async () => {
    expect(env.clientOrigins).toEqual(['https://app.example.com', 'https://other.example.com']);
    const ok = await request(app).get('/api/health').set('Origin', 'https://other.example.com');
    expect(ok.headers['access-control-allow-origin']).toBe('https://other.example.com');
    const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
    expect(ok.headers['access-control-allow-credentials']).toBeUndefined();
  });
});

describe('request handling', () => {
  it('rejects invalid JSON with 400 and oversized bodies with 413', async () => {
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{oops');
    expect(bad.status).toBe(400);
    const big = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(1.2 * 1024 * 1024) });
    expect(big.status).toBe(413);
  });

  it('rejects operator objects in the login body (NoSQL injection attempt)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  it('requires authentication on protected routes', async () => {
    for (const path of ['/api/transactions', '/api/dashboard', '/api/budgets', '/api/goals']) {
      expect((await request(app).get(path)).status).toBe(401);
    }
  });

  it('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('error handler', () => {
  const run = (err) => {
    const out = {};
    const res = { status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; } };
    errorHandler(err, {}, res, () => {});
    return out;
  };
  it('does not echo duplicate-key values', () => {
    const out = run(Object.assign(new Error('dup'), { code: 11000, keyValue: { email: 'secret@x.co' } }));
    expect(out.status).toBe(409);
    expect(JSON.stringify(out.body)).not.toContain('secret@x.co');
  });
  it('hides internals of unexpected errors in production', () => {
    const was = env.isProd;
    env.isProd = true;
    const out = run(new Error('db password is hunter2'));
    env.isProd = was;
    expect(out.status).toBe(500);
    expect(out.body.message).toBe('Internal server error');
    expect(out.body.stack).toBeUndefined();
  });
});

describe('startup config checks', () => {
  it('refuses wildcard origins', () => {
    const saved = { ...env };
    env.mongoUri = 'mongodb://x';
    env.clientOrigins = ['*'];
    expect(() => assertRequiredEnv()).toThrow(/exact origins/);
    Object.assign(env, saved);
  });
});
