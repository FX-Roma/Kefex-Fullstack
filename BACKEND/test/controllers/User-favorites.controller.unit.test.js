import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockFindOneAndUpdate = jest.fn();
const mockFind = jest.fn();
const mockFindOneAndDelete = jest.fn();

jest.unstable_mockModule('../../src/Models/Favorite.model.js', () => ({
  __esModule: true,
  default: {
    findOneAndUpdate: mockFindOneAndUpdate,
    find: mockFind,
    findOneAndDelete: mockFindOneAndDelete,
  },
}));

const {
  agregarFavorito,
  obtenerFavoritos,
  obtenerFavoritosPorUsuario,
  eliminarFavorito,
} = await import('../../src/Controller/User-favorites.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createQuery = (value) => {
  const q = {};
  q.populate = jest.fn(() => q);
  q.sort = jest.fn(() => Promise.resolve(value));
  return q;
};

describe('User-favorites.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('agregarFavorito responde 400 si faltan publicacionId y productoId', async () => {
    // ARRANGE
    const res = createResponse();

    // ACT
    await agregarFavorito({ auth: { id: 'u1' }, body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'publicacionId o productoId es obligatorio.' });
    expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
  });

  test('agregarFavorito crea favorito de publicación con upsert idempotente', async () => {
    // ARRANGE
    const favorito = { _id: 'f1', usuario: 'u1', publicacion: 'p1' };
    mockFindOneAndUpdate.mockResolvedValue(favorito);
    const res = createResponse();

    // ACT
    await agregarFavorito({ auth: { id: 'u1' }, body: { publicacionId: 'p1' } }, res);

    // ASSERT
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { usuario: 'u1', publicacion: 'p1' },
      { $setOnInsert: { usuario: 'u1', publicacion: 'p1' } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ favorito });
  });

  test('agregarFavorito crea favorito de producto cuando recibe productoId', async () => {
    // ARRANGE
    const favorito = { _id: 'f2', usuario: 'u1', producto: 'prod1' };
    mockFindOneAndUpdate.mockResolvedValue(favorito);
    const res = createResponse();

    // ACT
    await agregarFavorito({ auth: { id: 'u1' }, body: { productoId: 'prod1' } }, res);

    // ASSERT
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { usuario: 'u1', producto: 'prod1' },
      { $setOnInsert: { usuario: 'u1', producto: 'prod1' } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ favorito });
  });

  test('agregarFavorito responde 200 si MongoDB reporta clave duplicada 11000', async () => {
    // ARRANGE
    mockFindOneAndUpdate.mockRejectedValue({ code: 11000 });
    const res = createResponse();

    // ACT
    await agregarFavorito({ auth: { id: 'u1' }, body: { publicacionId: 'p1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'El favorito ya existe.' });
  });

  test('agregarFavorito responde 400 ante otros errores de persistencia', async () => {
    // ARRANGE
    mockFindOneAndUpdate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await agregarFavorito({ auth: { id: 'u1' }, body: { publicacionId: 'p1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'No fue posible agregar el favorito.' });
  });

  test('obtenerFavoritos lista los favoritos del usuario autenticado', async () => {
    // ARRANGE
    const favoritos = [{ _id: 'f1', producto: 'prod1' }];
    mockFind.mockReturnValue(createQuery(favoritos));
    const res = createResponse();

    // ACT
    await obtenerFavoritos({ auth: { id: 'u1' } }, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledWith({ usuario: 'u1' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ favoritos });
  });

  test('obtenerFavoritos responde 500 si falla la consulta', async () => {
    // ARRANGE
    const q = createQuery([]);
    q.sort.mockRejectedValue(new Error('DB Error'));
    mockFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await obtenerFavoritos({ auth: { id: 'u1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'No fue posible obtener los favoritos.' });
  });

  test('obtenerFavoritosPorUsuario responde 403 si no es dueño ni admin', async () => {
    // ARRANGE
    const res = createResponse();

    // ACT
    await obtenerFavoritosPorUsuario({ params: { usuarioId: 'u2' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'No tienes permiso para ver estos favoritos.' });
    expect(mockFind).not.toHaveBeenCalled();
  });

  test('obtenerFavoritosPorUsuario permite al dueño consultar sus favoritos', async () => {
    // ARRANGE
    const favoritos = [{ _id: 'f1' }];
    const q = {
      populate: jest.fn(),
    };
    q.populate.mockReturnValueOnce(q).mockResolvedValueOnce(favoritos);
    mockFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await obtenerFavoritosPorUsuario({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledWith({ usuario: 'u1' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ favoritos });
  });

  test('obtenerFavoritosPorUsuario permite al admin consultar favoritos de otro usuario', async () => {
    // ARRANGE
    const favoritos = [{ _id: 'f2' }];
    const q = {
      populate: jest.fn(),
    };
    q.populate.mockReturnValueOnce(q).mockResolvedValueOnce(favoritos);
    mockFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await obtenerFavoritosPorUsuario({ params: { usuarioId: 'u2' }, auth: { id: 'admin1', rol: 'admin' } }, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledWith({ usuario: 'u2' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ favoritos });
  });

  test('obtenerFavoritosPorUsuario responde 500 si falla la base de datos', async () => {
    // ARRANGE
    const q = {
      populate: jest.fn(),
    };
    q.populate.mockReturnValueOnce(q).mockRejectedValueOnce(new Error('DB Error'));
    mockFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await obtenerFavoritosPorUsuario({ params: { usuarioId: 'u1' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'No fue posible obtener los favoritos.' });
  });

  test('eliminarFavorito restringe el borrado al dueño si no es admin', async () => {
    // ARRANGE
    mockFindOneAndDelete.mockResolvedValue({ _id: 'f1' });
    const res = createResponse();

    // ACT
    await eliminarFavorito({ params: { id: 'f1' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(mockFindOneAndDelete).toHaveBeenCalledWith({ _id: 'f1', usuario: 'u1' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Favorito eliminado.' });
  });

  test('eliminarFavorito permite al admin borrar cualquier favorito', async () => {
    // ARRANGE
    mockFindOneAndDelete.mockResolvedValue({ _id: 'f1' });
    const res = createResponse();

    // ACT
    await eliminarFavorito({ params: { id: 'f1' }, auth: { id: 'admin1', rol: 'admin' } }, res);

    // ASSERT
    expect(mockFindOneAndDelete).toHaveBeenCalledWith({ _id: 'f1' });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('eliminarFavorito responde 404 si el favorito no existe', async () => {
    // ARRANGE
    mockFindOneAndDelete.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await eliminarFavorito({ params: { id: 'f404' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Favorito no encontrado.' });
  });

  test('eliminarFavorito responde 400 si el identificador es inválido', async () => {
    // ARRANGE
    mockFindOneAndDelete.mockRejectedValue(new Error('CastError'));
    const res = createResponse();

    // ACT
    await eliminarFavorito({ params: { id: 'bad-id' }, auth: { id: 'u1', rol: 'user' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ mensaje: 'Identificador de favorito no válido.' });
  });
});
