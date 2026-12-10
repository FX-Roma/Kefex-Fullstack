import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();

jest.unstable_mockModule('../../src/Models/Notification.model.js', () => ({
  __esModule: true,
  default: {
    create: mockCreate,
    find: mockFind,
    findByIdAndUpdate: mockFindByIdAndUpdate,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));

const {
  crearNotificacion,
  obtenerNotificaciones,
  marcarComoLeida,
  eliminarNotificacion,
} = await import('../../src/Controller/User-notifications.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('User-notifications.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('crearNotificacion crea la notificación y responde 201', async () => {
    // ARRANGE
    const payload = { usuario: 'u1', mensaje: 'Tienes un nuevo comentario' };
    const created = { _id: 'n1', ...payload, leida: false };
    mockCreate.mockResolvedValue(created);
    const res = createResponse();

    // ACT
    await crearNotificacion({ body: payload }, res);

    // ASSERT
    expect(mockCreate).toHaveBeenCalledWith(payload);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Notificación creada correctamente',
      notificacion: created,
    });
  });

  test('crearNotificacion responde 500 si falla la base de datos', async () => {
    // ARRANGE
    mockCreate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await crearNotificacion({ body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Error al crear la notificación',
      error: 'DB Error',
    });
  });

  test('obtenerNotificaciones consulta por usuarioId y ordena descendente', async () => {
    // ARRANGE
    const list = [{ _id: 'n1', usuario: 'u1' }];
    const sort = jest.fn().mockResolvedValue(list);
    mockFind.mockReturnValue({ sort });
    const res = createResponse();

    // ACT
    await obtenerNotificaciones({ params: { usuarioId: 'u1' } }, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledWith({ usuario: 'u1' });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ notificaciones: list });
  });

  test('obtenerNotificaciones responde 500 si falla la consulta', async () => {
    // ARRANGE
    mockFind.mockReturnValue({ sort: jest.fn().mockRejectedValue(new Error('DB Error')) });
    const res = createResponse();

    // ACT
    await obtenerNotificaciones({ params: { usuarioId: 'u1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Error al obtener las notificaciones',
      error: 'DB Error',
    });
  });

  test('marcarComoLeida actualiza a leida true o responde 404 si no existe', async () => {
    // ARRANGE
    const updated = { _id: 'n1', leida: true };
    mockFindByIdAndUpdate.mockResolvedValueOnce(updated).mockResolvedValueOnce(null);
    const resOk = createResponse();
    const resNotFound = createResponse();

    // ACT
    await marcarComoLeida({ params: { id: 'n1' } }, resOk);
    await marcarComoLeida({ params: { id: 'n404' } }, resNotFound);

    // ASSERT
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith('n1', { leida: true }, { new: true });
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json).toHaveBeenCalledWith({
      mensaje: 'Notificación marcada como leída',
      notificacion: updated,
    });
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resNotFound.json).toHaveBeenCalledWith({ mensaje: 'Notificación no encontrada' });
  });

  test('marcarComoLeida responde 500 si falla la actualización', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await marcarComoLeida({ params: { id: 'n1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      mensaje: 'Error al actualizar la notificación',
      error: 'DB Error',
    });
  });

  test('eliminarNotificacion elimina por ID, responde 404 si falta y 500 si falla', async () => {
    // ARRANGE
    mockFindByIdAndDelete
      .mockResolvedValueOnce({ _id: 'n1' })
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('DB Error'));
    const resOk = createResponse();
    const resNotFound = createResponse();
    const resError = createResponse();

    // ACT
    await eliminarNotificacion({ params: { id: 'n1' } }, resOk);
    await eliminarNotificacion({ params: { id: 'n404' } }, resNotFound);
    await eliminarNotificacion({ params: { id: 'bad' } }, resError);

    // ASSERT
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json).toHaveBeenCalledWith({ mensaje: 'Notificación eliminada correctamente' });
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resNotFound.json).toHaveBeenCalledWith({ mensaje: 'Notificación no encontrada' });
    expect(resError.status).toHaveBeenCalledWith(500);
    expect(resError.json).toHaveBeenCalledWith({
      mensaje: 'Error al eliminar la notificación',
      error: 'DB Error',
    });
  });
});
