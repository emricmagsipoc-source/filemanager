process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'docucore-test-secret-with-at-least-32-characters';
process.env.ADMIN_EMAILS = 'admin@example.com';

jest.mock('../config/mongo', () => require('./mockMongo'));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../app');
const { getStore, reset } = require('../config/mongo');

const tokenFor = (uid) => jwt.sign({ uid }, process.env.JWT_SECRET);

describe('MongoDB Auth API (/api/auth)', () => {
  beforeEach(() => reset());

  test('GET /api/auth/me rejects a missing access token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('POST /api/auth/register creates a password-hashed account', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Emyric Rosales',
      email: 'emyric@example.com',
      password: 'safePassword123',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('emyric@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    const [savedUser] = getStore('users').values();
    expect(savedUser.passwordHash).toBeTruthy();
  });

  test('GET /api/auth/me returns the account for a valid signed token', async () => {
    getStore('users').set('uid-101', {
      uid: 'uid-101',
      email: 'emyric@example.com',
      name: 'Emyric Rosales',
      role: 'user',
      storageQuota: 1024,
      passwordHash: 'private-hash',
    });

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenFor('uid-101')}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.uid).toBe('uid-101');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('Admin routes deny regular users and accept admin profiles', async () => {
    getStore('users').set('uid-user', { uid: 'uid-user', email: 'user@example.com', role: 'user' });
    const denied = await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${tokenFor('uid-user')}`);
    expect(denied.status).toBe(403);

    getStore('users').set('uid-admin', { uid: 'uid-admin', email: 'admin@example.com', role: 'admin' });
    const allowed = await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${tokenFor('uid-admin')}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.adminCount).toBe(1);
  });

  test('Firewall adds security headers and rejects suspicious paths and payloads', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['x-powered-by']).toBeUndefined();

    const traversal = await request(app).get('/api/files/%2e%2e/secret');
    expect(traversal.status).toBe(400);
    const pollution = await request(app)
      .post('/api/auth/profile')
      .set('Authorization', `Bearer ${tokenFor('uid-user')}`)
      .set('Content-Type', 'application/json')
      .send('{"__proto__":{"role":"admin"}}');
    expect(pollution.status).toBe(400);
  });
});
