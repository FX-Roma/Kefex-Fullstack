import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserFindById = jest.fn();
const mockFavFindOneAndUpdate = jest.fn();
const mockFavFind = jest.fn();
const mockFavFindOneAndDelete = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: {
    findById: mockUserFindById,
  },
}));

jest.unstable_mockModule('../../src/Models/Favorite.model.js', () => ({
  __esModule: true,
  default: {
    findOneAndUpdate: mockFavFindOneAndUpdate,
    find: mockFavFind,
    findOneAndDelete: mockFavFindOneAndDelete,
  },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-favorites-integration-secret';

const { default: app } = await import('../../src/server.js');

const member = { _id: 'user-1', rol: 'user', estado: 'activo', name: 'Member' };
const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin' };
const authUsers = {
  [member._id]: member,
  [admin._id]: admin,
};

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });

const createUserQuery = (value) => ({
  select: jest.fn(() => Promise.resolve(value)),
});

const createListQuery = (value) => {
  const q = {};
  q.populate = jest.fn(() => q);
  q.sort = jest.fn(() => Promise.resolve(value));
  return q;
};

describe('User-favorites.routes — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindById.mockImplementation((id) => createUserQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('rechaza peticiones sin token JWT con 401', async () => {
    // ARRANGE

    // ACT
    const response = await request(app).get('/api/favoritos');

    // ASSERT
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.error).toBe('Se requiere un token Bearer.');
  });

  test('POST /api/favoritos crea un favorito y responde 201', async () => {
    // ARRANGE
    const favorito = { _id: 'fav-1', usuario: member._id, publicacion: 'pub-1' };
    mockFavFindOneAndUpdate.mockResolvedValue(favorito);
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)
      .send({ publicacionId: 'pub-1' });

    // ASSERT
    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ favorito });
  });

  test('POST /api/favoritos responde 400 si falta publicacionId y productoId', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    // ASSERT
    expect(response.status).toBe(400);
    expect(response.body.mensaje).toBe('publicacionId o productoId es obligatorio.');
  });

  test('POST /api/favoritos responde 200 si el favorito ya existe (11000)', async () => {
    // ARRANGE
    mockFavFindOneAndUpdate.mockRejectedValue({ code: 11000 });
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)
      .send({ productoId: 'prod-1' });

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body.mensaje).toBe('El favorito ya existe.');
  });

  test('GET /api/favoritos devuelve los favoritos del usuario autenticado', async () => {
    // ARRANGE
    const favoritos = [{ _id: 'fav-1', usuario: member._id }];
    mockFavFind.mockReturnValue(createListQuery(favoritos));
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .get('/api/favoritos')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ favoritos });
  });

  test('GET /api/favoritos/usuario/:usuarioId bloquea acceso cruzado con 403', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .get('/api/favoritos/usuario/otro-usuario')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(403);
    expect(response.body.mensaje).toBe('No tienes permiso para ver estos favoritos.');
  });

  test('GET /api/favoritos/usuario/:usuarioId permite acceso al administrador', async () => {
    // ARRANGE
    const favoritos = [{ _id: 'fav-2', usuario: member._id }];
    const q = { populate: jest.fn() };
    q.populate.mockReturnValueOnce(q).mockResolvedValueOnce(favoritos);
    mockFavFind.mockReturnValue(q);
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .get(`/api/favoritos/usuario/${member._id}`)
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ favoritos });
  });

  test('DELETE /api/favoritos/:id elimina el favorito del usuario y responde 404 si no existe', async () => {
    // ARRANGE
    mockFavFindOneAndDelete
      .mockResolvedValueOnce({ _id: 'fav-1' })
      .mockResolvedValueOnce(null);
    const token = tokenFor(member._id);

    // ACT
    const okResponse = await request(app)
      .delete('/api/favoritos/fav-1')
      .set('Authorization', `Bearer ${token}`);
    const notFoundResponse = await request(app)
      .delete('/api/favoritos/fav-404')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(okResponse.status).toBe(200);
    expect(okResponse.body.mensaje).toBe('Favorito eliminado.');
    expect(notFoundResponse.status).toBe(404);
    expect(notFoundResponse.body.mensaje).toBe('Favorito no encontrado.');
  });
});
