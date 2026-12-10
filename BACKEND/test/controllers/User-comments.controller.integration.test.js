import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserFindById = jest.fn();
const mockCommentCreate = jest.fn();
const mockCommentFind = jest.fn();
const mockCommentFindById = jest.fn();
const mockOpinionFindById = jest.fn();
const mockOpinionFindByIdAndUpdate = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: { findById: mockUserFindById },
}));

jest.unstable_mockModule('../../src/Models/Comment.model.js', () => ({
  __esModule: true,
  default: {
    create: mockCommentCreate,
    find: mockCommentFind,
    findById: mockCommentFindById,
  },
}));

jest.unstable_mockModule('../../src/Models/Opinion.model.js', () => ({
  __esModule: true,
  default: {
    findById: mockOpinionFindById,
    findByIdAndUpdate: mockOpinionFindByIdAndUpdate,
  },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-comments-integration-secret';

const { default: app } = await import('../../src/server.js');

const member = { _id: 'user-1', rol: 'user', estado: 'activo', name: 'Member', avatar: '' };
const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin', avatar: '' };
const authUsers = { [member._id]: member, [admin._id]: admin };

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });

const createUserQuery = (value) => ({
  select: jest.fn(() => Promise.resolve(value)),
});

describe('User-comments.routes — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindById.mockImplementation((id) => createUserQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('GET /api/comments y GET /api/comments/:id son públicos', async () => {
    // ARRANGE
    const comments = [{ _id: 'c1', texto: 'Buen foro' }];
    const listQuery = { sort: jest.fn(), lean: jest.fn().mockResolvedValue(comments) };
    listQuery.sort.mockReturnValue(listQuery);
    mockCommentFind.mockReturnValue(listQuery);
    mockCommentFindById.mockReturnValue({ lean: jest.fn().mockResolvedValue(comments[0]) });

    // ACT
    const listRes = await request(app).get('/api/comments?opinionId=op-1');
    const detailRes = await request(app).get('/api/comments/c1');

    // ASSERT
    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({ result: 'fine', data: comments });
    expect(detailRes.status).toBe(200);
    expect(detailRes.body).toEqual({ result: 'fine', data: comments[0] });
  });

  test('POST /api/comments exige JWT, valida opinión existente y crea comentario', async () => {
    // ARRANGE
    const opinion = { _id: 'op-1', commentsCount: 0, save: jest.fn().mockResolvedValue(true) };
    const created = { _id: 'c1', opinion: 'op-1', texto: 'Totalmente de acuerdo' };
    mockOpinionFindById.mockResolvedValueOnce(null).mockResolvedValueOnce(opinion);
    mockCommentCreate.mockResolvedValue(created);
    const token = tokenFor(member._id);

    // ACT
    const unauthRes = await request(app).post('/api/comments').send({ opinionId: 'op-1', texto: 'Hola' });
    const missingOpRes = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${token}`)
      .send({ opinionId: 'op-404', texto: 'Hola' });
    const okRes = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${token}`)
      .send({ opinionId: 'op-1', texto: 'Totalmente de acuerdo' });

    // ASSERT
    expect(unauthRes.status).toBe(401);
    expect(missingOpRes.status).toBe(404);
    expect(okRes.status).toBe(201);
    expect(okRes.body.data).toEqual(created);
  });

  test('PUT /api/comments/:id impide editar comentario ajeno y permite al dueño', async () => {
    // ARRANGE
    const other = { _id: 'c2', autor: { usuarioId: 'user-2' }, save: jest.fn() };
    const own = {
      _id: 'c1',
      autor: { usuarioId: member._id },
      texto: 'Inicial',
      save: jest.fn().mockResolvedValue(true),
    };
    mockCommentFindById.mockResolvedValueOnce(other).mockResolvedValueOnce(own);
    const token = tokenFor(member._id);

    // ACT
    const forbiddenRes = await request(app)
      .put('/api/comments/c2')
      .set('Authorization', `Bearer ${token}`)
      .send({ texto: 'Editado' });
    const okRes = await request(app)
      .put('/api/comments/c1')
      .set('Authorization', `Bearer ${token}`)
      .send({ texto: 'Editado' });

    // ASSERT
    expect(forbiddenRes.status).toBe(403);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.texto).toBe('Editado');
  });

  test('DELETE /api/comments/:id permite al admin eliminar y decrementa commentsCount', async () => {
    // ARRANGE
    const comment = {
      _id: 'c1',
      opinion: 'op-1',
      autor: { usuarioId: member._id },
      deleteOne: jest.fn().mockResolvedValue(true),
    };
    mockCommentFindById.mockResolvedValue(comment);
    mockOpinionFindByIdAndUpdate.mockResolvedValue({});
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .delete('/api/comments/c1')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ result: 'fine', message: 'Comentario eliminado.' });
  });
});
