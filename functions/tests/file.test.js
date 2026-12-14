process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'docucore-test-secret-with-at-least-32-characters';

jest.mock('../config/mongo', () => require('./mockMongo'));
jest.mock('../services/storageService', () => ({
  buildStoragePath: (uid, name) => `users/${uid}/test-${name}`,
  createSignedUploadUrl: async (storagePath) => `/api/files/content?token=signed-${storagePath}`,
  createSignedDownloadUrl: async (storagePath) => `/api/files/content?token=download-${storagePath}`,
  verifyContentToken: () => null,
  getBucket: () => ({
    find: () => ({ limit: () => ({ toArray: async () => [{ length: 1024, metadata: { owner: 'uid-file-tester' } }] }) }),
  }),
  deleteStorageObject: async () => true,
  deleteManyStorageObjects: async () => {},
}));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../app');
const { getStore, reset } = require('../config/mongo');

const token = jwt.sign({ uid: 'uid-file-tester' }, process.env.JWT_SECRET);

describe('MongoDB Files API (/api/files)', () => {
  beforeEach(() => {
    reset();
    getStore('users').set('uid-file-tester', {
      uid: 'uid-file-tester',
      name: 'File Tester',
      email: 'files@example.com',
      storageQuota: 50 * 1024 * 1024,
      storageUsed: 0,
      role: 'user',
    });
  });

  test('POST /api/files/upload-url returns a signed GridFS upload URL', async () => {
    const res = await request(app)
      .post('/api/files/upload-url')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'report.pdf', mimeType: 'application/pdf', size: 2048 });

    expect(res.status).toBe(200);
    expect(res.body.data.uploadUrl).toContain('/api/files/content?token=');
    expect(res.body.data.storagePath).toContain('users/uid-file-tester/');
  });

  test('POST /api/files/register saves metadata in MongoDB and increments quota', async () => {
    const res = await request(app)
      .post('/api/files/register')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'notes.md',
        storagePath: 'users/uid-file-tester/test-notes.md',
        size: 1024,
        mimeType: 'text/markdown',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.file.name).toBe('notes.md');
    expect(res.body.data.file.category).toBe('code');
    expect(getStore('users').get('uid-file-tester').storageUsed).toBe(1024);
  });

  test('PATCH /api/files/:id/rename renames an owned file', async () => {
    getStore('files').set('f1', {
      name: 'old.txt', mimeType: 'text/plain', category: 'code', owner: 'uid-file-tester',
      folderId: null, trashed: false, size: 50,
    });

    const res = await request(app)
      .patch('/api/files/f1/rename')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'updated.txt' });

    expect(res.status).toBe(200);
    expect(res.body.data.file.name).toBe('updated.txt');
  });

  test('DELETE /api/files/:id moves a file to Trash', async () => {
    getStore('files').set('f2', { name: 'trashme.txt', owner: 'uid-file-tester', trashed: false, size: 50 });

    const res = await request(app).delete('/api/files/f2').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(getStore('files').get('f2').trashed).toBe(true);
  });

  test('GET /api/files/:id denies access to another user’s file', async () => {
    getStore('files').set('f-other', { name: 'private.txt', owner: 'other-uid', trashed: false });

    const res = await request(app).get('/api/files/f-other').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
