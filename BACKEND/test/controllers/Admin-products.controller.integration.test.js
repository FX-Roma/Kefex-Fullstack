import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockProductSave = jest.fn();
const mockProductFind = jest.fn();
const mockProductFindById = jest.fn();
const mockProductFindByIdAndUpdate = jest.fn();
const mockProductFindByIdAndDelete = jest.fn();
const mockUserFindById = jest.fn();

const mockProduct = jest.fn(function Product(data) {
  Object.assign(this, data);
  this.save = mockProductSave;
});
mockProduct.find = mockProductFind;
mockProduct.findById = mockProductFindById;
mockProduct.findByIdAndUpdate = mockProductFindByIdAndUpdate;
mockProduct.findByIdAndDelete = mockProductFindByIdAndDelete;

jest.unstable_mockModule('../../src/Models/Product.model.js', () => ({ __esModule: true, default: mockProduct }));
jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: { findById: mockUserFindById },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-admin-products-integration-secret';

const { default: app } = await import('../../src/server.js');

const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin' };
const member = { _id: 'member-1', rol: 'user', estado: 'activo', name: 'Member' };
const authUsers = { [admin._id]: admin, [member._id]: member };
const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });
const createQuery = (value) => {
  const query = {};
  query.select = jest.fn(() => query);
  query.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return query;
};

const product = {
  _id: 'product-1',
  nombre: 'Auriculares KEFEX',
  descripcion: 'Producto de prueba',
  precio: 129900,
  categoria: 'tecnologia',
  imagen: '',
  stock: 8,
  valoracion: 4.5,
};

describe('Admin-products routes — HTTP integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindById.mockImplementation((id) => createQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('GET collection is public and returns the product list', async () => {
    // ARRANGE
    mockProductFind.mockResolvedValue([product]);

    // ACT
    const response = await request(app).get('/api/productos');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual([product]);
    expect(mockProductFind).toHaveBeenCalledTimes(1);
  });

  test('GET detail is public and returns the requested product', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue(product);

    // ACT
    const response = await request(app).get('/api/productos/product-1');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual(product);
    expect(mockProductFindById).toHaveBeenCalledWith('product-1');
  });

  test('GET detail is public and returns 404 for an unknown product', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue(null);

    // ACT
    const response = await request(app).get('/api/productos/missing');

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ mensaje: 'Producto no encontrado' });
    expect(mockProductFindById).toHaveBeenCalledWith('missing');
  });

  test('POST rejects a request without a token', async () => {
    // ARRANGE

    // ACT
    const response = await request(app).post('/api/productos').send({ nombre: 'Producto' });

    // ASSERT
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(mockProductSave).not.toHaveBeenCalled();
  });

  test('POST rejects an authenticated user without the admin role', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Producto' });

    // ASSERT
    expect(response.status).toBe(403);
    expect(response.body.error).toBe('No tienes permisos para realizar esta acción.');
    expect(mockProductSave).not.toHaveBeenCalled();
  });

  test('POST allows an administrator to create a product', async () => {
    // ARRANGE
    mockProductSave.mockResolvedValue(product);
    const token = tokenFor(admin._id);
    const payload = {
      nombre: 'Auriculares KEFEX',
      descripcion: 'Producto de prueba',
      precio: 129900,
      categoria: 'tecnologia',
      stock: 8,
    };

    // ACT
    const response = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    // ASSERT
    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual(product);
    expect(mockProduct).toHaveBeenCalledWith(payload);
    expect(mockProductSave).toHaveBeenCalledTimes(1);
  });

  test('PUT rejects a normal user before reaching product persistence', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .put('/api/productos/product-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ precio: 99900 });

    // ASSERT
    expect(response.status).toBe(403);
    expect(mockProductFindByIdAndUpdate).not.toHaveBeenCalled();
  });

  test('PUT allows an administrator to update a product', async () => {
    // ARRANGE
    mockProductFindByIdAndUpdate.mockResolvedValue({ ...product, precio: 99900 });
    const token = tokenFor(admin._id);
    const update = { precio: 99900 };

    // ACT
    const response = await request(app)
      .put('/api/productos/product-1')
      .set('Authorization', `Bearer ${token}`)
      .send(update);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body.precio).toBe(99900);
    expect(mockProductFindByIdAndUpdate).toHaveBeenCalledWith('product-1', update, { new: true });
  });

  test('DELETE rejects requests without a token before reaching product persistence', async () => {
    // ARRANGE

    // ACT
    const response = await request(app).delete('/api/productos/product-1');

    // ASSERT
    expect(response.status).toBe(401);
    expect(mockProductFindByIdAndDelete).not.toHaveBeenCalled();
  });

  test('DELETE allows an administrator to delete a product', async () => {
    // ARRANGE
    mockProductFindByIdAndDelete.mockResolvedValue(product);
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .delete('/api/productos/product-1')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ mensaje: 'Producto eliminado correctamente' });
    expect(mockProductFindByIdAndDelete).toHaveBeenCalledWith('product-1');
  });

  test('rejects an invalid bearer token before reaching product persistence', async () => {
    // ARRANGE

    // ACT
    const response = await request(app)
      .post('/api/productos')
      .set('Authorization', 'Bearer invalid-token')
      .send({ nombre: 'Producto' });

    // ASSERT
    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Token inválido o expirado.');
    expect(mockProductSave).not.toHaveBeenCalled();
  });
});
