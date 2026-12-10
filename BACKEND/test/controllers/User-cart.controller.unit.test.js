import { beforeEach, describe, expect, jest, test } from '@jest/globals';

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
  instance.populate.mockResolvedValue(instance);
  return instance;
});
MockCarrito.findOne = mockCartFindOne;
MockCarrito.create = mockCartCreate;

jest.unstable_mockModule('../../src/Models/Cart.model.js', () => ({
  __esModule: true,
  default: MockCarrito,
}));

jest.unstable_mockModule('../../src/Models/Product.model.js', () => ({
  __esModule: true,
  default: {
    findById: mockProductFindById,
  },
}));

const {
  obtenerCarrito,
  agregarAlCarrito,
  actualizarCantidadCarrito,
  eliminarDelCarrito,
  vaciarCarrito,
} = await import('../../src/Controller/User-cart.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createCartFindOneQuery = (cart) => ({
  populate: jest.fn(() => Promise.resolve(cart)),
  then: (resolve, reject) => Promise.resolve(cart).then(resolve, reject),
});

const makeCartDoc = (items = []) => {
  const productos = [...items];
  productos.id = jest.fn((id) => productos.find((entry) => entry._id === id) || null);
  const cart = {
    _id: 'cart-1',
    usuario: 'u1',
    productos,
    total: 0,
    save: jest.fn().mockResolvedValue(true),
    populate: jest.fn(),
  };
  cart.populate.mockResolvedValue(cart);
  return cart;
};

describe('User-cart.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('obtenerCarrito responde 400 si no hay usuarioId', async () => {
    // ARRANGE
    const res = createResponse();

    // ACT
    await obtenerCarrito({ params: {}, auth: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Se requiere el usuario' });
  });

  test('obtenerCarrito responde 403 si consulta el carrito de otro usuario sin ser admin', async () => {
    // ARRANGE
    const res = createResponse();

    // ACT
    await obtenerCarrito({ params: { usuarioId: 'u2' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'No tienes permiso para acceder a este carrito' });
  });

  test('obtenerCarrito devuelve el carrito existente del usuario', async () => {
    // ARRANGE
    const cart = { _id: 'cart-1', usuario: 'u1', productos: [] };
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    const res = createResponse();

    // ACT
    await obtenerCarrito({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(cart);
    expect(mockCartCreate).not.toHaveBeenCalled();
  });

  test('obtenerCarrito crea un carrito nuevo si el usuario aún no tiene uno', async () => {
    // ARRANGE
    const createdCart = { _id: 'cart-new', usuario: 'u1', productos: [] };
    mockCartFindOne
      .mockReturnValueOnce(createCartFindOneQuery(null))
      .mockReturnValueOnce(createCartFindOneQuery(createdCart));
    mockCartCreate.mockResolvedValue(createdCart);
    const res = createResponse();

    // ACT
    await obtenerCarrito({ params: {}, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(mockCartCreate).toHaveBeenCalledWith({ usuario: 'u1' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(createdCart);
  });

  test('obtenerCarrito responde 500 si falla la consulta', async () => {
    // ARRANGE
    mockCartFindOne.mockReturnValue({
      populate: jest.fn().mockRejectedValue(new Error('DB Error')),
    });
    const res = createResponse();

    // ACT
    await obtenerCarrito({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al obtener el carrito', error: 'DB Error' });
  });

  test('agregarAlCarrito responde 400 si falta productoId o la cantidad es inválida', async () => {
    // ARRANGE
    const resMissing = createResponse();
    const resInvalidQty = createResponse();

    // ACT
    await agregarAlCarrito({ auth: { id: 'u1' }, body: {} }, resMissing);
    await agregarAlCarrito({ auth: { id: 'u1' }, body: { productoId: 'p1', cantidad: 0 } }, resInvalidQty);

    // ASSERT
    expect(resMissing.status).toHaveBeenCalledWith(400);
    expect(resMissing.json).toHaveBeenCalledWith({ mensaje: 'productoId es obligatorio' });
    expect(resInvalidQty.status).toHaveBeenCalledWith(400);
    expect(resInvalidQty.json).toHaveBeenCalledWith({ mensaje: 'La cantidad debe ser un entero mayor a 0' });
  });

  test('agregarAlCarrito responde 404 si el producto no existe', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await agregarAlCarrito({ auth: { id: 'u1' }, body: { productoId: 'p404', cantidad: 1 } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Producto no encontrado' });
  });

  test('agregarAlCarrito responde 409 si supera el stock disponible', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue({ _id: 'p1', precio: 100, stock: 2 });
    const cart = makeCartDoc([{ _id: 'i1', producto: 'p1', cantidad: 2, subtotal: 200 }]);
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    const res = createResponse();

    // ACT
    await agregarAlCarrito({ auth: { id: 'u1' }, body: { productoId: 'p1', cantidad: 1 } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'La cantidad solicitada supera el stock disponible',
      stockDisponible: 2,
    });
  });

  test('agregarAlCarrito crea carrito si no existe y agrega un nuevo producto', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue({ _id: 'p1', precio: 50, stock: 10 });
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(null));
    const res = createResponse();

    // ACT
    await agregarAlCarrito({ auth: { id: 'u1' }, body: { productoId: 'p1', cantidad: 2 } }, res);

    // ASSERT
    expect(MockCarrito).toHaveBeenCalledWith({ usuario: 'u1', productos: [] });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0].mensaje).toBe('Producto agregado al carrito');
    expect(res.json.mock.calls[0][0].carrito.total).toBe(100);
  });

  test('agregarAlCarrito suma cantidad si el producto ya estaba en el carrito', async () => {
    // ARRANGE
    mockProductFindById.mockResolvedValue({ _id: 'p1', precio: 25, stock: 10 });
    const cart = makeCartDoc([{ _id: 'i1', producto: 'p1', cantidad: 1, subtotal: 25 }]);
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    const res = createResponse();

    // ACT
    await agregarAlCarrito({ auth: { id: 'u1' }, body: { productoId: 'p1', cantidad: 3 } }, res);

    // ASSERT
    expect(cart.productos[0].cantidad).toBe(4);
    expect(cart.productos[0].subtotal).toBe(100);
    expect(cart.total).toBe(100);
    expect(cart.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('agregarAlCarrito responde 400 si ocurre un error de base de datos', async () => {
    // ARRANGE
    mockProductFindById.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await agregarAlCarrito({ auth: { id: 'u1' }, body: { productoId: 'p1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al agregar al carrito', error: 'DB Error' });
  });

  test('actualizarCantidadCarrito valida cantidad, permisos y existencia de carrito, ítem y producto', async () => {
    // ARRANGE
    const resBadQty = createResponse();
    const resForbidden = createResponse();
    const resNoCart = createResponse();
    const resNoItem = createResponse();
    const resNoProd = createResponse();
    const emptyCart = makeCartDoc([]);
    const cartWithItem = makeCartDoc([{ _id: 'i1', producto: 'p1', cantidad: 1, subtotal: 10 }]);
    mockCartFindOne
      .mockReturnValueOnce(createCartFindOneQuery(null))
      .mockReturnValueOnce(createCartFindOneQuery(emptyCart))
      .mockReturnValueOnce(createCartFindOneQuery(cartWithItem));
    mockProductFindById.mockResolvedValueOnce(null);

    // ACT
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1' }, body: { cantidad: -1 } }, resBadQty);
    await actualizarCantidadCarrito({ params: { usuarioId: 'u2', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 2 } }, resForbidden);
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 2 } }, resNoCart);
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 2 } }, resNoItem);
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 2 } }, resNoProd);

    // ASSERT
    expect(resBadQty.status).toHaveBeenCalledWith(400);
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(resNoCart.status).toHaveBeenCalledWith(404);
    expect(resNoItem.status).toHaveBeenCalledWith(404);
    expect(resNoProd.status).toHaveBeenCalledWith(404);
  });

  test('actualizarCantidadCarrito responde 409 si supera stock y 200 si actualiza correctamente', async () => {
    // ARRANGE
    const cart = makeCartDoc([{ _id: 'i1', producto: 'p1', cantidad: 1, subtotal: 30 }]);
    mockCartFindOne.mockReturnValue(createCartFindOneQuery(cart));
    mockProductFindById.mockResolvedValue({ _id: 'p1', precio: 30, stock: 5 });
    const resOverStock = createResponse();
    const resOk = createResponse();

    // ACT
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 6 } }, resOverStock);
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 4 } }, resOk);

    // ASSERT
    expect(resOverStock.status).toHaveBeenCalledWith(409);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(cart.productos[0].cantidad).toBe(4);
    expect(cart.productos[0].subtotal).toBe(120);
    expect(cart.total).toBe(120);
  });

  test('actualizarCantidadCarrito responde 400 si falla la base de datos', async () => {
    // ARRANGE
    mockCartFindOne.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await actualizarCantidadCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' }, body: { cantidad: 2 } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al actualizar la cantidad', error: 'DB Error' });
  });

  test('eliminarDelCarrito valida permisos, 404 y elimina el ítem recalculando total', async () => {
    // ARRANGE
    const resForbidden = createResponse();
    const resNoCart = createResponse();
    const resNoItem = createResponse();
    const resOk = createResponse();
    const item = {
      _id: 'i1',
      subtotal: 40,
      deleteOne: jest.fn(() => {
        const idx = cartWithItem.productos.indexOf(item);
        if (idx >= 0) cartWithItem.productos.splice(idx, 1);
      }),
    };
    const emptyCart = makeCartDoc([]);
    const cartWithItem = makeCartDoc([item, { _id: 'i2', subtotal: 60 }]);
    mockCartFindOne
      .mockReturnValueOnce(createCartFindOneQuery(null))
      .mockReturnValueOnce(createCartFindOneQuery(emptyCart))
      .mockReturnValueOnce(createCartFindOneQuery(cartWithItem));

    // ACT
    await eliminarDelCarrito({ params: { usuarioId: 'u2', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' } }, resForbidden);
    await eliminarDelCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' } }, resNoCart);
    await eliminarDelCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' } }, resNoItem);
    await eliminarDelCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' } }, resOk);

    // ASSERT
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(resNoCart.status).toHaveBeenCalledWith(404);
    expect(resNoItem.status).toHaveBeenCalledWith(404);
    expect(item.deleteOne).toHaveBeenCalled();
    expect(cartWithItem.total).toBe(60);
    expect(resOk.status).toHaveBeenCalledWith(200);
  });

  test('eliminarDelCarrito responde 500 si falla la base de datos', async () => {
    // ARRANGE
    mockCartFindOne.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await eliminarDelCarrito({ params: { usuarioId: 'u1', itemId: 'i1' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al eliminar del carrito', error: 'DB Error' });
  });

  test('vaciarCarrito valida permisos, 404, vacía el carrito y maneja error 500', async () => {
    // ARRANGE
    const resForbidden = createResponse();
    const resNoCart = createResponse();
    const resOk = createResponse();
    const resError = createResponse();
    const cart = makeCartDoc([{ _id: 'i1', subtotal: 50 }]);
    mockCartFindOne
      .mockReturnValueOnce(createCartFindOneQuery(null))
      .mockReturnValueOnce(createCartFindOneQuery(cart))
      .mockRejectedValueOnce(new Error('DB Error'));

    // ACT
    await vaciarCarrito({ params: { usuarioId: 'u2' }, auth: { id: 'u1', rol: 'user' } }, resForbidden);
    await vaciarCarrito({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, resNoCart);
    await vaciarCarrito({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, resOk);
    await vaciarCarrito({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, resError);

    // ASSERT
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(resNoCart.status).toHaveBeenCalledWith(404);
    expect(cart.productos).toEqual([]);
    expect(cart.total).toBe(0);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resError.status).toHaveBeenCalledWith(500);
  });
});
