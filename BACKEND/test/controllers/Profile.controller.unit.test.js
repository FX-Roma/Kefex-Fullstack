import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockFindByIdAndUpdate = jest.fn();
const mockFind = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: {
    findByIdAndUpdate: mockFindByIdAndUpdate,
    find: mockFind,
  },
}));

const {
  obtenerPerfil,
  actualizarPerfil,
  listarUsuariosAdmin,
} = await import('../../src/Controller/Profile.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createUpdateQuery = (value) => ({
  select: jest.fn(() => ({
    lean: jest.fn(() => Promise.resolve(value)),
  })),
});

const createListQuery = (value) => {
  const q = {};
  q.select = jest.fn(() => q);
  q.sort = jest.fn(() => q);
  q.lean = jest.fn(() => Promise.resolve(value));
  return q;
};

describe('Profile.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('obtenerPerfil devuelve los datos públicos del usuario autenticado sin password', async () => {
    // ARRANGE
    const req = {
      usuario: {
        _id: { toString: () => 'u1' },
        name: 'Ada Lovelace',
        email: 'ada@example.test',
        rol: 'user',
        avatar: 'ada.png',
        biografia: 'Ingeniera',
        createdAt: '2026-01-01T00:00:00.000Z',
        password: 'secret',
      },
    };
    const res = createResponse();

    // ACT
    await obtenerPerfil(req, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      user: {
        id: 'u1',
        name: 'Ada Lovelace',
        email: 'ada@example.test',
        rol: 'user',
        avatar: 'ada.png',
        biografia: 'Ingeniera',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain('secret');
  });

  test('actualizarPerfil valida nombre vacío y biografía mayor a 280 caracteres', async () => {
    // ARRANGE
    const resEmptyName = createResponse();
    const resLongBio = createResponse();

    // ACT
    await actualizarPerfil({ auth: { id: 'u1' }, body: { name: '   ' } }, resEmptyName);
    await actualizarPerfil({ auth: { id: 'u1' }, body: { biografia: 'a'.repeat(281) } }, resLongBio);

    // ASSERT
    expect(resEmptyName.status).toHaveBeenCalledWith(400);
    expect(resEmptyName.json).toHaveBeenCalledWith({ error: 'El nombre no puede estar vacío.' });
    expect(resLongBio.status).toHaveBeenCalledWith(400);
    expect(resLongBio.json).toHaveBeenCalledWith({ error: 'La biografía no puede superar 280 caracteres.' });
    expect(mockFindByIdAndUpdate).not.toHaveBeenCalled();
  });

  test('actualizarPerfil responde 404 si el usuario no existe', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockReturnValue(createUpdateQuery(null));
    const res = createResponse();

    // ACT
    await actualizarPerfil({ auth: { id: 'u404' }, body: { name: 'Ada' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Usuario no encontrado.' });
  });

  test('actualizarPerfil aplica whitelist, recorta espacios y responde 200', async () => {
    // ARRANGE
    const updated = {
      _id: { toString: () => 'u1' },
      name: 'Ada L.',
      email: 'ada@example.test',
      rol: 'user',
      avatar: 'new.png',
      biografia: 'Bio corta',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    mockFindByIdAndUpdate.mockReturnValue(createUpdateQuery(updated));
    const res = createResponse();

    // ACT
    await actualizarPerfil(
      {
        auth: { id: 'u1' },
        body: { name: ' Ada L. ', avatar: ' new.png ', biografia: ' Bio corta ', rol: 'admin' },
      },
      res,
    );

    // ASSERT
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      'u1',
      { name: 'Ada L.', avatar: 'new.png', biografia: 'Bio corta' },
      { new: true, runValidators: true },
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Perfil actualizado.',
      user: {
        id: 'u1',
        name: 'Ada L.',
        email: 'ada@example.test',
        rol: 'user',
        avatar: 'new.png',
        biografia: 'Bio corta',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
  });

  test('actualizarPerfil responde 400 si falla la actualización', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockReturnValue({
      select: jest.fn(() => ({
        lean: jest.fn().mockRejectedValue(new Error('DB Error')),
      })),
    });
    const res = createResponse();

    // ACT
    await actualizarPerfil({ auth: { id: 'u1' }, body: { name: 'Ada' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'No fue posible actualizar el perfil.' });
  });

  test('listarUsuariosAdmin consulta proyección segura ordenada descendente', async () => {
    // ARRANGE
    const users = [{ _id: 'u1', name: 'Ada', email: 'ada@example.test', rol: 'user' }];
    const q = createListQuery(users);
    mockFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await listarUsuariosAdmin({}, res);

    // ASSERT
    expect(q.select).toHaveBeenCalledWith('name email rol estado avatar createdAt');
    expect(q.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ users });
  });
});
