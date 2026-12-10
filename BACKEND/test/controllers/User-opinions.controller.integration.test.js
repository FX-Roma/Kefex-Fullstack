import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserFindById = jest.fn();
const mockSave = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();

const MockForumOpinion = jest.fn().mockImplementation((data) => ({
  ...data,
  save: mockSave,
}));
MockForumOpinion.find = mockFind;
MockForumOpinion.findById = mockFindById;
MockForumOpinion.findByIdAndUpdate = mockFindByIdAndUpdate;
MockForumOpinion.findByIdAndDelete = mockFindByIdAndDelete;

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: { findById: mockUserFindById },
}));

jest.unstable_mockModule('../../src/Models/Opinion.model.js', () => ({
  __esModule: true,
  default: MockForumOpinion,
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-opinions-integration-secret';

const { default: app } = await import('../../src/server.js');

const member = { _id: 'user-1', rol: 'user', estado: 'activo', name: 'Member', avatar: '' };
const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin', avatar: '' };
const authUsers = { [member._id]: member, [admin._id]: admin };

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });

const createUserQuery = (value) => ({
  select: jest.fn(() => Promise.resolve(value)),
});

describe('User-opinions.routes — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindById.mockImplementation((id) => createUserQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('GET /api/opinions y GET /api/opinions/:id son públicos', async () => {
    // ARRANGE
    const opinions = [{ _id: 'op-1', title: 'Apple Watch' }];
    mockFind.mockReturnValue({ sort: jest.fn().mockResolvedValue(opinions) });
    mockFindById.mockResolvedValue(opinions[0]);

    // ACT
    const listRes = await request(app).get('/api/opinions');
    const detailRes = await request(app).get('/api/opinions/op-1');

    // ASSERT
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual(opinions);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).toEqual(opinions[0]);
  });

  test('POST /api/opinions exige JWT y crea la opinión con 201', async () => {
    // ARRANGE
    const saved = { _id: 'op-1', title: 'Mercado Libre', opinion: 'Envío rápido' };
    mockSave.mockResolvedValue(saved);
    const token = tokenFor(member._id);

    // ACT
    const unauthRes = await request(app).post('/api/opinions').send({ title: 'T', opinion: 'O' });
    const authRes = await request(app)
      .post('/api/opinions')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Mercado Libre', opinion: 'Envío rápido' });

    // ASSERT
    expect(unauthRes.status).toBe(401);
    expect(authRes.status).toBe(201);
    expect(authRes.body.data).toEqual(saved);
  });

  test('PUT /api/opinions/:id bloquea edición de otro usuario con 403 y permite al dueño', async () => {
    // ARRANGE
    const otherOpinion = { _id: 'op-2', author: { userId: 'user-2' } };
    const ownOpinion = { _id: 'op-1', author: { userId: member._id } };
    const updatedOpinion = { _id: 'op-1', title: 'Actualizada', opinion: 'Editada' };
    mockFindById.mockResolvedValueOnce(otherOpinion).mockResolvedValueOnce(ownOpinion);
    mockFindByIdAndUpdate.mockResolvedValue(updatedOpinion);
    const token = tokenFor(member._id);

    // ACT
    const forbiddenRes = await request(app)
      .put('/api/opinions/op-2')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'X' });
    const okRes = await request(app)
      .put('/api/opinions/op-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Actualizada', opinion: 'Editada' });

    // ASSERT
    expect(forbiddenRes.status).toBe(403);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data).toEqual(updatedOpinion);
  });

  test('DELETE /api/opinions/:id requiere rol admin (403 para user, 200 para admin)', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue({ _id: 'op-1' });
    const userToken = tokenFor(member._id);
    const adminToken = tokenFor(admin._id);

    // ACT
    const userRes = await request(app)
      .delete('/api/opinions/op-1')
      .set('Authorization', `Bearer ${userToken}`);
    const adminRes = await request(app)
      .delete('/api/opinions/op-1')
      .set('Authorization', `Bearer ${adminToken}`);

    // ASSERT
    expect(userRes.status).toBe(403);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.message).toBe('Forum opinion deleted successfully');
  });
});
