import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserFindById = jest.fn();
const mockCartFindOne = jest.fn();
const mockCartCreate = jest.fn();
const mockProductFindById = jest.fn();

const MockCarrito = jest.fn().mockImplementation((data = {}) => {
  const instance = {
    ...data,
    productos: data.productos || [],
    total: data.total || 0,
    save: jest.fn().mockResolvedValue(true),
    populate: jest.fn(),
  };
  instance.populate.mockResolvedValue({
    _id: 'cart-new',
    usuario: instance.usuario,
    productos: instance.productos,
    total: instance.total,
  });
  return instance;
});
MockCarrito.findOne = mockCartFindOne;
MockCarrito.create = mockCartCreate;

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: { findById: mockUserFindById },
}));

jest.unstable_mockModule('../../src/Models/Cart.model.js', () => ({
  __esModule: true,
  default: MockCarrito,
}));

jest.unstable_mockModule('../../src/Models/Product.model.js', () => ({
  __esModule: true,
  default: { findById: mockProductFindById },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-cart-integration-secret';

const { default: app } = await import('../../src/server.js');

const member = { _id: 'user-1', rol: 'user', estado: 'activo', name: 'Member' };
const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin' };
const authUsers = { [member._id]: member, [admin._id]: admin };

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });

const createUserQuery = (value) => ({
  select: jest.fn(() => Promise.resolve(value)),
});

const createCartFindOneQuery = (cart) => ({
  populate: jest.fn(() => Promise.resolve(cart)),
  then: (resolve, reject) => Promise.resolve(cart).then(resolve, reject),
});

describe('User-cart.routes — integration', () => {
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
    const response = await request(app).get('/api/carrito/user-1');

    // ASSERT
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.error).toBe('Se requiere un token Bearer.');
  });

  test('GET /api/carrito/:usuarioId bloquea acceso a carrito ajeno con 403', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .get('/api/carrito/user-2')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(403);
    expect(response.body.mensaje).toBe('No tienes permiso para acceder a este carrito');
  });

  test('GET /api/carrito/:usuarioId retorna el carrito del usuario autenticado', async () => {
    // ARRANGE
    const cart = { _id: 'cart-1', usuario: member._id, productos: [], total: 0 };
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .get(`/api/carrito/${member._id}`)
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual(cart);
  });

  test('POST /api/carrito/items agrega un producto y calcula total desde servidor', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue({ _id: 'prod-1', precio: 50, stock: 5 });
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(null));
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/carrito/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productoId: 'prod-1', cantidad: 2 });

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body.mensaje).toBe('Producto agregado al carrito');
    expect(response.body.carrito.total).toBe(100);
  });

  test('POST /api/carrito/items responde 404 si el producto no existe', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue(null);
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/carrito/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productoId: 'prod-404', cantidad: 1 });

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body.mensaje).toBe('Producto no encontrado');
  });

  test('PUT /api/carrito/:usuarioId/items/:itemId actualiza la cantidad del ítem', async () => {
    // ARRANGE
    const productos = [{ _id: 'item-1', producto: 'prod-1', cantidad: 1, subtotal: 50 }];
    productos.id = jest.fn(() => productos[0]);
    const cart = {
      _id: 'cart-1',
      usuario: member._id,
      productos,
      total: 50,
      save: jest.fn().mockResolvedValue(true),
      populate: jest.fn(),
    };
    cart.populate.mockResolvedValue({ _id: 'cart-1', usuario: member._id, productos, total: 150 });
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    mockProductFindById.mockResolvedValue({ _id: 'prod-1', precio: 50, stock: 10 });
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .put(`/api/carrito/${member._id}/items/item-1`)
      .set('Authorization', `Bearer ${token}`)
      .send({ cantidad: 3 });

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body.mensaje).toBe('Cantidad actualizada');
    expect(cart.total).toBe(150);
  });

  test('DELETE /api/carrito/:usuarioId/items/:itemId elimina un ítem y DELETE /api/carrito/:usuarioId vacía el carrito', async () => {
    // ARRANGE
    const item = { _id: 'item-1', subtotal: 50, deleteOne: jest.fn() };
    const productos = [item];
    productos.id = jest.fn(() => item);
    item.deleteOne.mockImplementation(() => {
      productos.length = 0;
    });
    const cart = {
      _id: 'cart-1',
      usuario: member._id,
      productos,
      total: 50,
      save: jest.fn().mockResolvedValue(true),
      populate: jest.fn(),
    };
    cart.populate.mockResolvedValue({ _id: 'cart-1', usuario: member._id, productos: [], total: 0 });
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    const token = tokenFor(admin._id);

    // ACT
    const deleteItemRes = await request(app)
      .delete(`/api/carrito/${member._id}/items/item-1`)
      .set('Authorization', `Bearer ${token}`);
    const clearCartRes = await request(app)
      .delete(`/api/carrito/${member._id}`)
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(deleteItemRes.status).toBe(200);
    expect(deleteItemRes.body.mensaje).toBe('Producto eliminado del carrito');
    expect(clearCartRes.status).toBe(200);
    expect(clearCartRes.body.mensaje).toBe('Carrito vaciado correctamente');
  });
});
