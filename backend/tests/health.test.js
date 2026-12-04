'use strict';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../app');

describe('GET /api/health', () => {
  it('returns service status as JSON', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('finsight-backend');
    expect(res.body.status).toBe('ok');
    // No DB connected in this test
    expect(res.body.database).toBe('disconnected');
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404 instead of an HTML page', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('malformed JSON', () => {
  it('returns 400 for a broken request body', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid JSON body');
  });
});
