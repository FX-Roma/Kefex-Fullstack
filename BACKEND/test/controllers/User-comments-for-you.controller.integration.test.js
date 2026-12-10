import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserFindById = jest.fn();
const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: { findById: mockUserFindById },
}));

jest.unstable_mockModule('../../src/Models/CommentForYou.model.js', () => ({
  __esModule: true,
  default: {
    create: mockCreate,
    find: mockFind,
    findById: mockFindById,
  },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-comments-for-you-integration-secret';

const { default: app } = await import('../../src/server.js');

const member = { _id: 'user-1', rol: 'user', estado: 'activo', name: 'Member', avatar: '' };
const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin', avatar: '' };
const authUsers = { [member._id]: member, [admin._id]: admin };

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });

const createUserQuery = (value) => ({
  select: jest.fn(() => Promise.resolve(value)),
});

describe('User-comments-for-you.routes — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindById.mockImplementation((id) => createUserQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('GET /api/comments-for-you y GET /api/comments-for-you/:id son públicos', async () => {
    // ARRANGE
    const comments = [{ _id: 'c1', texto: 'Muy útil' }];
    mockFind.mockReturnValue({ sort: jest.fn().mockResolvedValue(comments) });
    mockFindById.mockResolvedValue(comments[0]);

    // ACT
    const listRes = await request(app).get('/api/comments-for-you?publicacion=p1');
    const detailRes = await request(app).get('/api/comments-for-you/c1');

    // ASSERT
    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({ result: 'fine', data: comments });
    expect(detailRes.status).toBe(200);
    expect(detailRes.body).toEqual({ result: 'fine', data: comments[0] });
  });

  test('GET /api/comments-for-you/:id responde 404 si el comentario no existe', async () => {
    // ARRANGE
    mockFindById.mockResolvedValue(null);

    // ACT
    const response = await request(app).get('/api/comments-for-you/c404');

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ result: 'error', message: 'Comment not found.' });
  });

  test('POST /api/comments-for-you exige JWT y crea comentario cuando es válido', async () => {
    // ARRANGE
    const created = { _id: 'c1', texto: 'Excelente' };
    mockCreate.mockResolvedValue(created);
    const token = tokenFor(member._id);

    // ACT
    const unauthRes = await request(app).post('/api/comments-for-you').send({ texto: 'Hola' });
    const authRes = await request(app)
      .post('/api/comments-for-you')
      .set('Authorization', `Bearer ${token}`)
      .send({ texto: 'Excelente', publicacion: 'p1' });

    // ASSERT
    expect(unauthRes.status).toBe(401);
    expect(authRes.status).toBe(201);
    expect(authRes.body).toEqual({ result: 'fine', data: created });
  });

  test('PUT /api/comments-for-you/:id valida ownership y actualiza cuando es dueño', async () => {
    // ARRANGE
    const otherComment = { _id: 'c2', autor: { usuarioId: 'user-2' }, save: jest.fn() };
    const ownComment = {
      _id: 'c1',
      autor: { usuarioId: member._id },
      texto: 'Inicial',
      save: jest.fn().mockResolvedValue(true),
    };
    mockFindById.mockResolvedValueOnce(otherComment).mockResolvedValueOnce(ownComment);
    const token = tokenFor(member._id);

    // ACT
    const forbiddenRes = await request(app)
      .put('/api/comments-for-you/c2')
      .set('Authorization', `Bearer ${token}`)
      .send({ texto: 'Editado' });
    const okRes = await request(app)
      .put('/api/comments-for-you/c1')
      .set('Authorization', `Bearer ${token}`)
      .send({ texto: 'Editado' });

    // ASSERT
    expect(forbiddenRes.status).toBe(403);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.texto).toBe('Editado');
  });

  test('DELETE /api/comments-for-you/:id permite eliminar al dueño o admin', async () => {
    // ARRANGE
    const comment = {
      _id: 'c1',
      autor: { usuarioId: member._id },
      deleteOne: jest.fn().mockResolvedValue(true),
    };
    mockFindById.mockResolvedValue(comment);
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .delete('/api/comments-for-you/c1')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ result: 'fine', message: 'Comment deleted.' });
  });
});
