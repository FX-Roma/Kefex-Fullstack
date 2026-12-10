import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockSave = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();

const mockProducto = jest.fn(function Producto(data) {
  Object.assign(this, data);
  this.save = mockSave;
});
mockProducto.find = mockFind;
mockProducto.findById = mockFindById;
mockProducto.findByIdAndUpdate = mockFindByIdAndUpdate;
mockProducto.findByIdAndDelete = mockFindByIdAndDelete;

jest.unstable_mockModule('../../src/Models/Product.model.js', () => ({
  __esModule: true,
  default: mockProducto,
}));

const controller = await import('../../src/Controller/Admin-products.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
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

describe('Admin-products.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('crearProducto guarda el body y responde 201', async () => {
    // ARRANGE
    mockSave.mockResolvedValue(product);
    const req = { body: { ...product, _id: undefined } };
    const res = createResponse();

    // ACT
    await controller.crearProducto(req, res);

    // ASSERT
    expect(mockProducto).toHaveBeenCalledWith(req.body);
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(product);
  });

  test('crearProducto responde 500 cuando falla el guardado', async () => {
    // ARRANGE
    mockSave.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.crearProducto({ body: { nombre: 'Producto' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al crear el producto', error: 'DB Error' });
  });

  test('obtenerProductos devuelve todos los productos', async () => {
    // ARRANGE
    const products = [product];
    mockFind.mockResolvedValue(products);
    const res = createResponse();

    // ACT
    await controller.obtenerProductos({}, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(products);
  });

  test('obtenerProductos responde 500 ante un error de consulta', async () => {
    // ARRANGE
    mockFind.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.obtenerProductos({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al obtener productos', error: 'DB Error' });
  });

  test('obtenerProductoPorId devuelve el producto encontrado', async () => {
    // ARRANGE
    mockFindById.mockResolvedValue(product);
    const res = createResponse();

    // ACT
    await controller.obtenerProductoPorId({ params: { id: 'product-1' } }, res);

    // ASSERT
    expect(mockFindById).toHaveBeenCalledWith('product-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(product);
  });

  test('obtenerProductoPorId responde 404 cuando no existe', async () => {
    // ARRANGE
    mockFindById.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.obtenerProductoPorId({ params: { id: 'missing' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Producto no encontrado' });
  });

  test('obtenerProductoPorId responde 500 cuando falla la consulta', async () => {
    // ARRANGE
    mockFindById.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.obtenerProductoPorId({ params: { id: 'invalid' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al buscar producto', error: 'DB Error' });
  });

  test('actualizarProducto actualiza por ID y devuelve el documento actualizado', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockResolvedValue(product);
    const update = { precio: 99900 };
    const res = createResponse();

    // ACT
    await controller.actualizarProducto({ params: { id: 'product-1' }, body: update }, res);

    // ASSERT
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith('product-1', update, { new: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(product);
  });

  test('actualizarProducto responde 500 cuando falla la actualización', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.actualizarProducto({ params: { id: 'product-1' }, body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al actualizar producto', error: 'DB Error' });
  });

  test('eliminarProducto elimina por ID y responde confirmación', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(product);
    const res = createResponse();

    // ACT
    await controller.eliminarProducto({ params: { id: 'product-1' } }, res);

    // ASSERT
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('product-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Producto eliminado correctamente' });
  });

  test('eliminarProducto responde 500 cuando falla la eliminación', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.eliminarProducto({ params: { id: 'product-1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Error al eliminar producto', error: 'DB Error' });
  });
});
