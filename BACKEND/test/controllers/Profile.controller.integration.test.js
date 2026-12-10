import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockFindById = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFind = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: {
    findById: mockFindById,
    findByIdAndUpdate: mockFindByIdAndUpdate,
    find: mockFind,
  },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-profile-integration-secret';

const { default: app } = await import('../../src/server.js');

const member = {
  _id: 'user-1',
  rol: 'user',
  estado: 'activo',
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  avatar: 'ada.png',
  biografia: 'Dev',
  createdAt: '2026-01-01T00:00:00.000Z',
};
const admin = {
  _id: 'admin-1',
  rol: 'admin',
  estado: 'activo',
  name: 'Admin',
  email: 'admin@example.test',
  avatar: '',
  biografia: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};
const authUsers = { [member._id]: member, [admin._id]: admin };

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });

const createUserQuery = (value) => ({
  select: jest.fn(() => Promise.resolve(value)),
});

const createListQuery = (value) => {
  const q = {};
  q.select = jest.fn(() => q);
  q.sort = jest.fn(() => q);
  q.lean = jest.fn(() => Promise.resolve(value));
  return q;
};

describe('Profile.routes — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFindById.mockImplementation((id) => createUserQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('GET /api/usuario/profile exige JWT y devuelve el perfil autenticado', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const unauthRes = await request(app).get('/api/usuario/profile');
    const authRes = await request(app)
      .get('/api/usuario/profile')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(unauthRes.status).toBe(401);
    expect(authRes.status).toBe(200);
    expect(authRes.body.user).toEqual({
      id: member._id,
      name: member.name,
      email: member.email,
      rol: member.rol,
      avatar: member.avatar,
      biografia: member.biografia,
      createdAt: member.createdAt,
    });
  });

  test('PUT /api/usuario/profile actualiza el perfil y rechaza nombre vacío', async () => {
    // ARRANGE
    const updated = { ...member, name: 'Ada Byron', biografia: 'Matemática' };
    mockFindByIdAndUpdate.mockReturnValue({
      select: jest.fn(() => ({
        lean: jest.fn().mockResolvedValue(updated),
      })),
    });
    const token = tokenFor(member._id);

    // ACT
    const badRes = await request(app)
      .put('/api/usuario/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '   ' });
    const okRes = await request(app)
      .put('/api/usuario/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ada Byron', biografia: 'Matemática' });

    // ASSERT
    expect(badRes.status).toBe(400);
    expect(okRes.status).toBe(200);
    expect(okRes.body.message).toBe('Perfil actualizado.');
    expect(okRes.body.user.name).toBe('Ada Byron');
  });

  test('GET /api/usuario/admin/all requiere rol admin y devuelve proyección segura', async () => {
    // ARRANGE
    const users = [{ _id: member._id, name: member.name, email: member.email, rol: 'user' }];
    mockFind.mockReturnValue(createListQuery(users));
    const userToken = tokenFor(member._id);
    const adminToken = tokenFor(admin._id);

    // ACT
    const userRes = await request(app)
      .get('/api/usuario/admin/all')
      .set('Authorization', `Bearer ${userToken}`);
    const adminRes = await request(app)
      .get('/api/usuario/admin/all')
      .set('Authorization', `Bearer ${adminToken}`);

    // ASSERT
    expect(userRes.status).toBe(403);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body).toEqual({ users });
  });
});
