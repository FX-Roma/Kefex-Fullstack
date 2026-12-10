import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockFindById = jest.fn();
const mockFind = jest.fn();
const mockExists = jest.fn();
const mockCreate = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: {
    findById: mockFindById,
    find: mockFind,
    exists: mockExists,
    create: mockCreate,
    findByIdAndUpdate: mockFindByIdAndUpdate,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-admin-users-integration-secret';

const { default: app } = await import('../../src/server.js');

const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin' };
const member = { _id: 'member-1', rol: 'user', estado: 'activo', name: 'Member' };
const managedUser = {
  _id: 'managed-user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  rol: 'user',
  estado: 'activo',
};
const authUsers = {
  [admin._id]: admin,
  [member._id]: member,
  [managedUser._id]: managedUser,
};
const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });
const createQuery = (value) => {
  const query = {};
  query.select = jest.fn(() => query);
  query.sort = jest.fn(() => query);
  query.lean = jest.fn(() => Promise.resolve(value));
  query.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return query;
};

const adminToken = () => tokenFor(admin._id);

describe('Admin-users routes — HTTP integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExists.mockResolvedValue(false);
    mockFindById.mockImplementation((id) => createQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('rejects protected requests without a bearer token', async () => {
    // ARRANGE

    // ACT
    const response = await request(app).get('/api/usuarios');

    // ASSERT
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.error).toBe('Se requiere un token Bearer.');
  });

  test('rejects a valid user token for administrator-only routes', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .get('/api/usuarios')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(403);
    expect(response.body.error).toBe('No tienes permisos para realizar esta acción.');
  });

  test('returns the user list to an administrator without password fields', async () => {
    // ARRANGE
    const users = [managedUser];
    const query = createQuery(users);
    mockFind.mockReturnValue(query);
    const token = adminToken();

    // ACT
    const response = await request(app)
      .get('/api/usuarios')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ usuarios: users });
    expect(query.select).toHaveBeenCalledWith('-password');
    expect(response.text).not.toContain('password');
  });

  test('returns a user detail to an administrator without password fields', async () => {
    // ARRANGE
    const token = adminToken();

    // ACT
    const response = await request(app)
      .get('/api/usuarios/managed-user-1')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ usuario: managedUser });
    expect(response.text).not.toContain('password');
  });

  test('creates a normal user through the administrator route', async () => {
    // ARRANGE
    const created = { ...managedUser, _id: 'created-user-1' };
    mockCreate.mockResolvedValue({ ...created, password: 'hashed-password' });
    const payload = { name: 'Ada Lovelace', email: 'ada@example.test', password: 'password123' };
    const token = adminToken();

    // ACT
    const response = await request(app)
      .post('/api/usuarios')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    // ASSERT
    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.user).toEqual({ id: created._id, name: created.name, email: created.email, rol: created.rol });
    expect(response.text).not.toContain('password');
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ name: payload.name, email: payload.email, rol: 'user' }));
    expect(mockCreate.mock.calls[0][0].password).not.toBe(payload.password);
  });

  test('rejects incomplete normal-user registration data with 400', async () => {
    // ARRANGE
    const token = adminToken();

    // ACT
    const response = await request(app)
      .post('/api/usuarios')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ada', email: 'ada@example.test', password: 'short' });

    // ASSERT
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('mínimo 8 caracteres');
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('returns 409 when an administrator creates an existing email', async () => {
    // ARRANGE
    mockExists.mockResolvedValue(true);
    const token = adminToken();

    // ACT
    const response = await request(app)
      .post('/api/usuarios')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ada', email: 'ada@example.test', password: 'password123' });

    // ASSERT
    expect(response.status).toBe(409);
    expect(response.body.message).toBe('El correo ya está registrado.');
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('creates an administrator only through the dedicated protected route', async () => {
    // ARRANGE
    mockCreate.mockResolvedValue({ _id: 'created-admin-1', name: 'Root', email: 'root@example.test', rol: 'admin' });
    const payload = { name: 'Root', email: 'root@example.test', password: 'long-password-123' };
    const token = adminToken();

    // ACT
    const response = await request(app)
      .post('/api/usuarios/admin')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    // ASSERT
    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({ id: 'created-admin-1', name: 'Root', email: 'root@example.test', rol: 'admin' });
    expect(response.text).not.toContain('password');
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ name: 'Root', email: 'root@example.test', rol: 'admin' }));
    expect(mockCreate.mock.calls[0][0].password).not.toBe(payload.password);
  });

  test('rejects administrator creation when the password is shorter than twelve characters', async () => {
    // ARRANGE
    const token = adminToken();

    // ACT
    const response = await request(app)
      .post('/api/usuarios/admin')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Root', email: 'root@example.test', password: 'short' });

    // ASSERT
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('minimum 12 characters');
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('updates a managed user and does not expose the password', async () => {
    // ARRANGE
    const updatedUser = { ...managedUser, name: 'Ada Byron' };
    const query = createQuery(updatedUser);
    mockFindByIdAndUpdate.mockReturnValue(query);
    const token = adminToken();
    const update = { name: 'Ada Byron', password: 'new-password' };

    // ACT
    const response = await request(app)
      .put('/api/usuarios/managed-user-1')
      .set('Authorization', `Bearer ${token}`)
      .send(update);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ usuario: updatedUser });
    expect(response.text).not.toContain('password');
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith('managed-user-1', expect.objectContaining({ name: 'Ada Byron' }), { new: true, runValidators: true });
    expect(mockFindByIdAndUpdate.mock.calls[0][1].password).not.toBe(update.password);
  });

  test('returns 404 when the administrator updates a user that does not exist', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockReturnValue(createQuery(null));
    const token = adminToken();

    // ACT
    const response = await request(app)
      .put('/api/usuarios/missing-user')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Unknown' });

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Usuario no encontrado.');
  });

  test('deletes a managed user through the administrator route', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(managedUser);
    const token = adminToken();

    // ACT
    const response = await request(app)
      .delete('/api/usuarios/managed-user-1')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'Usuario eliminado.' });
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('managed-user-1');
  });

  test('returns 404 when the administrator deletes a missing user', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(null);
    const token = adminToken();

    // ACT
    const response = await request(app)
      .delete('/api/usuarios/missing-user')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Usuario no encontrado.');
  });

  test('rejects malformed bearer tokens', async () => {
    // ARRANGE

    // ACT
    const response = await request(app)
      .get('/api/usuarios')
      .set('Authorization', 'Bearer not-a-jwt');

    // ASSERT
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Token inválido o expirado.');
  });
});
