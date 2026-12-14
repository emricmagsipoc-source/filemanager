process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'docucore-test-secret-with-at-least-32-characters';

jest.mock('../config/mongo', () => require('./mockMongo'));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../app');
const { getStore, reset } = require('../config/mongo');

const token = jwt.sign({ uid: 'uid-folder-tester' }, process.env.JWT_SECRET);

describe('MongoDB Folders API (/api/folders)', () => {
  beforeEach(() => {
    reset();
    getStore('users').set('uid-folder-tester', {
      uid: 'uid-folder-tester',
      name: 'Folder Tester',
      email: 'folders@example.com',
      storageQuota: 50 * 1024 * 1024,
      storageUsed: 0,
      role: 'user',
    });
  });

  test('POST /api/folders creates a folder with a unique name', async () => {
    getStore('folders').set('fold-existing', {
      name: 'Designs', parentId: null, owner: 'uid-folder-tester', trashed: false,
    });

    const res = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Designs' });

    expect(res.status).toBe(201);
    expect(res.body.data.folder.name).toBe('Designs (1)');
  });

  test('PATCH /api/folders/:id/move prevents moving a folder into itself', async () => {
    getStore('folders').set('fold-1', {
      name: 'Root Folder', parentId: null, owner: 'uid-folder-tester', trashed: false,
    });

    const res = await request(app)
      .patch('/api/folders/fold-1/move')
      .set('Authorization', `Bearer ${token}`)
      .send({ parentId: 'fold-1' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/itself/i);
  });

  test('PATCH /api/folders/:id/star toggles the starred status', async () => {
    getStore('folders').set('fold-2', {
      name: 'Archive', parentId: null, owner: 'uid-folder-tester', starred: false, trashed: false,
    });

    const res = await request(app)
      .patch('/api/folders/fold-2/star')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(200);
    expect(getStore('folders').get('fold-2').starred).toBe(true);
  });

  test('GET /api/folders/root/contents lists the current user’s items', async () => {
    getStore('folders').set('fold-root', {
      name: 'Projects', parentId: null, owner: 'uid-folder-tester', trashed: false,
    });
    getStore('files').set('file-root', {
      name: 'readme.md', folderId: null, owner: 'uid-folder-tester', trashed: false,
    });

    const res = await request(app)
      .get('/api/folders/root/contents')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.folders).toHaveLength(1);
    expect(res.body.data.files).toHaveLength(1);
  });
});
