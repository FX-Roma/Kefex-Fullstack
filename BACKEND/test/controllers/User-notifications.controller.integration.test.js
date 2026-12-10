import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import express from 'express';
import request from 'supertest';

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

const { default: serverApp } = await import('../../src/server.js');
const {
  crearNotificacion,
  obtenerNotificaciones,
  marcarComoLeida,
  eliminarNotificacion,
} = await import('../../src/Controller/User-notifications.controller.js');

const notificationsApp = express();
notificationsApp.use(express.json());
notificationsApp.post('/api/notificaciones', crearNotificacion);
notificationsApp.get('/api/notificaciones/:usuarioId', obtenerNotificaciones);
notificationsApp.patch('/api/notificaciones/:id/leida', marcarComoLeida);
notificationsApp.delete('/api/notificaciones/:id', eliminarNotificacion);

describe('User-notifications.controller — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('server.js responde 404 mientras no exista un router montado para notificaciones', async () => {
    // ARRANGE

    // ACT
    const response = await request(serverApp).get('/api/notificaciones/u1');

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Ruta no encontrada' });
  });

  test('POST /api/notificaciones crea notificación vía HTTP con status 201', async () => {
    // ARRANGE
    const payload = { usuario: 'u1', mensaje: 'Nueva respuesta' };
    const created = { _id: 'n1', ...payload, leida: false };
    mockCreate.mockResolvedValue(created);

    // ACT
    const response = await request(notificationsApp)
      .post('/api/notificaciones')
      .send(payload);

    // ASSERT
    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      mensaje: 'Notificación creada correctamente',
      notificacion: created,
    });
  });

  test('GET /api/notificaciones/:usuarioId retorna las notificaciones del usuario', async () => {
    // ARRANGE
    const list = [{ _id: 'n1', usuario: 'u1', mensaje: 'Hola' }];
    mockFind.mockReturnValue({ sort: jest.fn().mockResolvedValue(list) });

    // ACT
    const response = await request(notificationsApp).get('/api/notificaciones/u1');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ notificaciones: list });
  });

  test('PATCH /api/notificaciones/:id/leida y DELETE /api/notificaciones/:id manejan 200 y 404', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockResolvedValueOnce({ _id: 'n1', leida: true }).mockResolvedValueOnce(null);
    mockFindByIdAndDelete.mockResolvedValueOnce({ _id: 'n1' }).mockResolvedValueOnce(null);

    // ACT
    const patchOk = await request(notificationsApp).patch('/api/notificaciones/n1/leida');
    const patchMissing = await request(notificationsApp).patch('/api/notificaciones/n404/leida');
    const deleteOk = await request(notificationsApp).delete('/api/notificaciones/n1');
    const deleteMissing = await request(notificationsApp).delete('/api/notificaciones/n404');

    // ASSERT
    expect(patchOk.status).toBe(200);
    expect(patchOk.body.notificacion.leida).toBe(true);
    expect(patchMissing.status).toBe(404);
    expect(deleteOk.status).toBe(200);
    expect(deleteMissing.status).toBe(404);
  });
});
