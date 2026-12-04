
'use strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';

/**
 * End-to-end tests of the auth HTTP layer (routing, validation, bcrypt, JWT, middleware).
 * The User model is replaced by a tiny in-memory fake so no database is required.
 * Database-level behaviour (unique email index) is covered by `npm run db:check`.
 */
jest.mock('../models/User', () => {
  const store = [];
  let counter = 0;

  const make = (data) => ({
    ...data,
    _id: String(++counter),
    toJSON() {
      const { passwordHash, toJSON, save, ...rest } = this;
      return rest;
    },
    async save() {
      return this;
    },
  });

  const query = (value) =>
    Object.assign(Promise.resolve(value), {
      select: async () => value,
    });

  return {
    exists: async ({ email }) =>
      store.find((u) => u.email === email) ? { _id: 1 } : null,

    create: async (data) => {
      const u = make(data);
      store.push(u);
      return u;
    },

    findOne: ({ email }) =>
      query(store.find((u) => u.email === email) || null),

    findById: (id) =>
      query(store.find((u) => u._id === String(id)) || null),
  };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');

const creds = {
  name: 'Asha Rao',
  email: 'Asha@Example.com',
  password: 'Passw0rd123',
};

let token;

describe('POST /api/auth/register', () => {
  it('creates an account and returns a token, never the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('asha@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();

    token = res.body.token;
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(409);
  });

  it('returns per-field validation errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'bad', password: 'short' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.details)).toEqual(
      expect.arrayContaining(['name', 'email', 'password'])
    );
  });

  it('requires a letter and a number in the password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...creds, email: 'x@y.co', password: 'onlyletters' });

    expect(res.status).toBe(400);
    expect(res.body.details.password).toMatch(/letter and a number/);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials (email case-insensitive)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ASHA@example.com', password: creds.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('gives the same error for wrong password and unknown email', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'WrongPass1' });

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'WrongPass1' });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });
});

describe('protected routes', () => {
  it('rejects requests with no token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });

  it('rejects a malformed or tampered token', async () => {
    const bad = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.token');

    expect(bad.status).toBe(401);

    const tampered = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}x`);

    expect(tampered.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const expired = jwt.sign({}, process.env.JWT_SECRET, {
      subject: '1',
      expiresIn: -10,
    });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/expired/i);
  });

  it('rejects a token signed with a different secret', async () => {
    const forged = jwt.sign(
      {},
      'another-secret-another-secret-another',
      { subject: '1' }
    );

    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${forged}`)
      ).status
    ).toBe(401);
  });

  it('rejects an unsigned "alg: none" token', async () => {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: '1' })}.`;

    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${none}`)
      ).status
    ).toBe(401);
  });

  it('rejects a valid token for a user that no longer exists', async () => {
    const ghost = jwt.sign({}, process.env.JWT_SECRET, {
      subject: '9999',
    });

    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${ghost}`)
      ).status
    ).toBe(401);
  });

  it('returns the current user for a valid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('asha@example.com');
  });
});

describe('profile and password', () => {
  const auth = () => ({
    Authorization: `Bearer ${token}`,
  });

  it('updates the name, ignoring fields it should not accept', async () => {
    const res = await request(app)
      .patch('/api/auth/me')
      .set(auth())
      .send({ name: 'Asha R', email: 'hacker@x.co' });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Asha R');
    expect(res.body.user.email).toBe('asha@example.com');
  });

  it('rejects an empty update', async () => {
    expect(
      (await request(app).patch('/api/auth/me').set(auth()).send({})).status
    ).toBe(400);
  });

  it('refuses a wrong current password', async () => {
    const res = await request(app)
      .put('/api/auth/password')
      .set(auth())
      .send({
        currentPassword: 'Nope12345',
        newPassword: 'NewPass123',
      });

    expect(res.status).toBe(400);
    expect(res.body.details.currentPassword).toBeDefined();
  });

  it('changes the password; the old one stops working', async () => {
    const ok = await request(app)
      .put('/api/auth/password')
      .set(auth())
      .send({
        currentPassword: creds.password,
        newPassword: 'NewPass123',
      });

    expect(ok.status).toBe(200);

    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: creds.email, password: creds.password })
      ).status
    ).toBe(401);

    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: creds.email, password: 'NewPass123' })
      ).status
    ).toBe(200);
  });

  it('logs out older tokens after a password change but keeps the new one working', async () => {
    // Get a fresh token using the new password.
    const currentLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: creds.email,
        password: 'NewPass123',
      });

    expect(currentLogin.status).toBe(200);

    const meResponse = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${currentLogin.body.token}`);

    expect(meResponse.status).toBe(200);

    const me = meResponse.body.user;

    // Create a token issued before the password change.
    const oldToken = jwt.sign(
      { iat: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET,
      {
        subject: String(me._id),
        algorithm: 'HS256',
      }
    );

    const before = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);

    expect(before.status).toBe(401);
    expect(before.body.message).toMatch(/Password was changed/);

    // A newly issued token should work.
    const login = await request(app)
      .post('/api/auth/login')
      .send({
        email: creds.email,
        password: 'NewPass123',
      });

    expect(login.status).toBe(200);

    const fresh = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(fresh.status).toBe(200);
  });

  it('returns a fresh token when the password changes', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({
        email: creds.email,
        password: 'NewPass123',
      });

    const res = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({
        currentPassword: 'NewPass123',
        newPassword: 'Another123',
      });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
  });
});
