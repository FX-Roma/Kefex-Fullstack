import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockExists = jest.fn();
const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();
const mockHash = jest.fn();

jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: {
    exists: mockExists,
    create: mockCreate,
    find: mockFind,
    findById: mockFindById,
    findByIdAndUpdate: mockFindByIdAndUpdate,
    findByIdAndDelete: mockFindByIdAndDelete,
  },
}));
jest.unstable_mockModule('bcryptjs', () => ({ __esModule: true, default: { hash: mockHash } }));

const controller = await import('../../src/Controller/Admin-users.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createQuery = (value) => {
  const query = {};
  query.select = jest.fn(() => query);
  query.sort = jest.fn(() => query);
  query.lean = jest.fn(() => Promise.resolve(value));
  return query;
};

const user = {
  _id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  rol: 'user',
  estado: 'activo',
};

describe('Admin-users.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExists.mockResolvedValue(false);
    mockHash.mockResolvedValue('hashed-password');
  });

  test('crearUsuario normaliza los datos, cifra la contraseña y no la devuelve', async () => {
    // ARRANGE
    mockCreate.mockResolvedValue({ ...user, password: 'hashed-password' });
    const req = { body: { name: ' Ada Lovelace ', email: ' ADA@EXAMPLE.TEST ', password: 'password123', rol: ' user ' } };
    const res = createResponse();

    // ACT
    await controller.crearUsuario(req, res);

    // ASSERT
    expect(mockCreate).toHaveBeenCalledWith({ name: 'Ada Lovelace', email: 'ada@example.test', password: 'hashed-password', rol: 'user' });
    expect(mockHash).toHaveBeenCalledWith('password123', 12);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ user: { id: user._id, name: user.name, email: user.email, rol: user.rol } });
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain('password');
  });

  test('crearUsuario rechaza tipos incorrectos y campos obligatorios incompletos', async () => {
    // ARRANGE
    const invalidRequests = [
      { body: { name: ' ', email: 'ada@example.test', password: 'password123' } },
      { body: { name: 'Ada', email: ' ', password: 'password123' } },
      { body: { name: 'Ada', email: 'ada@example.test', password: 'short' } },
      { body: { name: 12, email: {}, password: 123456789 } },
    ];
    const responses = invalidRequests.map(() => createResponse());

    // ACT
    for (let index = 0; index < invalidRequests.length; index += 1) {
      await controller.crearUsuario(invalidRequests[index], responses[index]);
    }

    // ASSERT
    for (const res of responses) expect(res.status).toHaveBeenCalledWith(400);
    expect(mockExists).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('crearUsuario responde 409 si el correo ya existe', async () => {
    // ARRANGE
    mockExists.mockResolvedValue(true);
    const res = createResponse();

    // ACT
    await controller.crearUsuario({ body: { name: 'Ada', email: 'ADA@example.test', password: 'password123' } }, res);

    // ASSERT
    expect(mockExists).toHaveBeenCalledWith({ email: 'ada@example.test' });
    expect(res.status).toHaveBeenCalledWith(409);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('crearUsuario responde 500 si falla la persistencia', async () => {
    // ARRANGE
    mockCreate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.crearUsuario({ body: { name: 'Ada', email: 'ada@example.test', password: 'password123' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'No fue posible crear el usuario.' });
  });

  test('obtenerUsuarios proyecta datos sin contraseña y ordena por creación descendente', async () => {
    // ARRANGE
    const users = [user];
    const query = createQuery(users);
    mockFind.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.obtenerUsuarios({}, res);

    // ASSERT
    expect(query.select).toHaveBeenCalledWith('-password');
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ usuarios: users });
  });

  test('obtenerUsuarios responde 500 si falla la consulta', async () => {
    // ARRANGE
    const query = createQuery(null);
    query.lean.mockRejectedValue(new Error('DB Error'));
    mockFind.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.obtenerUsuarios({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'No fue posible obtener los usuarios.' });
  });

  test('obtenerUsuarioPorId devuelve el usuario sin contraseña', async () => {
    // ARRANGE
    const query = createQuery(user);
    mockFindById.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.obtenerUsuarioPorId({ params: { id: 'user-1' } }, res);

    // ASSERT
    expect(mockFindById).toHaveBeenCalledWith('user-1');
    expect(query.select).toHaveBeenCalledWith('-password');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ usuario: user });
  });

  test('obtenerUsuarioPorId responde 404 cuando no encuentra el usuario', async () => {
    // ARRANGE
    mockFindById.mockReturnValue(createQuery(null));
    const res = createResponse();

    // ACT
    await controller.obtenerUsuarioPorId({ params: { id: 'missing' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Usuario no encontrado.' });
  });

  test('obtenerUsuarioPorId responde 400 cuando la consulta falla', async () => {
    // ARRANGE
    const query = createQuery(null);
    query.lean.mockRejectedValue(new Error('CastError'));
    mockFindById.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.obtenerUsuarioPorId({ params: { id: 'invalid-id' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'ID de usuario no válido.' });
  });

  test('actualizarUsuario aplica campos permitidos, normaliza email y rol y cifra contraseña', async () => {
    // ARRANGE
    const query = createQuery({ ...user, name: 'Ada Byron' });
    mockFindByIdAndUpdate.mockReturnValue(query);
    const body = {
      name: 'Ada Byron',
      avatar: '/uploads/avatar.webp',
      biografia: 'Matemática',
      estado: 'activo',
      email: ' ADA@EXAMPLE.TEST ',
      password: 'new-password',
      rol: ' ADMIN ',
      ignoredField: 'must-not-persist',
    };
    const res = createResponse();

    // ACT
    await controller.actualizarUsuario({ params: { id: 'user-1' }, body }, res);

    // ASSERT
    expect(mockHash).toHaveBeenCalledWith('new-password', 12);
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith('user-1', {
      name: 'Ada Byron',
      avatar: '/uploads/avatar.webp',
      biografia: 'Matemática',
      estado: 'activo',
      email: 'ada@example.test',
      password: 'hashed-password',
      rol: 'admin',
    }, { new: true, runValidators: true });
    expect(query.select).toHaveBeenCalledWith('-password');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain('password');
  });

  test('actualizarUsuario permite una actualización vacía y omite campos opcionales', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockReturnValue(createQuery(user));
    const res = createResponse();

    // ACT
    await controller.actualizarUsuario({ params: { id: 'user-1' }, body: {} }, res);

    // ASSERT
    expect(mockHash).not.toHaveBeenCalled();
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith('user-1', {}, { new: true, runValidators: true });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('actualizarUsuario responde 404 cuando el usuario no existe', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockReturnValue(createQuery(null));
    const res = createResponse();

    // ACT
    await controller.actualizarUsuario({ params: { id: 'missing' }, body: { name: 'Ada' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Usuario no encontrado.' });
  });

  test('actualizarUsuario responde 400 si falla la actualización', async () => {
    // ARRANGE
    const query = createQuery(null);
    query.lean.mockRejectedValue(new Error('DB Error'));
    mockFindByIdAndUpdate.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.actualizarUsuario({ params: { id: 'user-1' }, body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'No fue posible actualizar el usuario.' });
  });

  test('eliminarUsuario elimina un usuario existente', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(user);
    const res = createResponse();

    // ACT
    await controller.eliminarUsuario({ params: { id: 'user-1' } }, res);

    // ASSERT
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('user-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: 'Usuario eliminado.' });
  });

  test('eliminarUsuario responde 404 si el documento no existe', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.eliminarUsuario({ params: { id: 'missing' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Usuario no encontrado.' });
  });

  test('eliminarUsuario responde 400 si el ID provoca un error de persistencia', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockRejectedValue(new Error('CastError'));
    const res = createResponse();

    // ACT
    await controller.eliminarUsuario({ params: { id: 'invalid-id' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'ID de usuario no válido.' });
  });

  test('crearAdministrador valida longitud, normaliza email y fuerza el rol admin', async () => {
    // ARRANGE
    mockCreate.mockResolvedValue({ ...user, rol: 'admin', email: 'root@example.test' });
    const res = createResponse();

    // ACT
    await controller.crearAdministrador({ body: { name: ' Root ', email: ' ROOT@EXAMPLE.TEST ', password: 'long-password-123' } }, res);

    // ASSERT
    expect(mockCreate).toHaveBeenCalledWith({ name: 'Root', email: 'root@example.test', password: 'hashed-password', rol: 'admin' });
    expect(mockHash).toHaveBeenCalledWith('long-password-123', 12);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain('password');
  });

  test('crearAdministrador rechaza datos obligatorios y contraseñas menores de doce caracteres', async () => {
    // ARRANGE
    const invalidRequests = [
      { body: { name: '', email: 'root@example.test', password: 'long-password-123' } },
      { body: { name: 'Root', email: '', password: 'long-password-123' } },
      { body: { name: 'Root', email: 'root@example.test', password: 'short' } },
      { body: { name: 4, email: {}, password: 'long-password-123' } },
      { body: { name: 'Root', email: 'root@example.test', password: 123456789012 } },
    ];
    const responses = invalidRequests.map(() => createResponse());

    // ACT
    for (let index = 0; index < invalidRequests.length; index += 1) {
      await controller.crearAdministrador(invalidRequests[index], responses[index]);
    }

    // ASSERT
    for (const res of responses) expect(res.status).toHaveBeenCalledWith(400);
    expect(mockExists).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('crearAdministrador responde 409 si el correo ya está registrado', async () => {
    // ARRANGE
    mockExists.mockResolvedValue(true);
    const res = createResponse();

    // ACT
    await controller.crearAdministrador({ body: { name: 'Root', email: 'root@example.test', password: 'long-password-123' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(409);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('crearAdministrador mapea el índice único de MongoDB a 409', async () => {
    // ARRANGE
    mockCreate.mockRejectedValue({ code: 11000 });
    const res = createResponse();

    // ACT
    await controller.crearAdministrador({ body: { name: 'Root', email: 'root@example.test', password: 'long-password-123' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ message: 'Email is already registered.' });
  });

  test('crearAdministrador responde 500 ante un error inesperado', async () => {
    // ARRANGE
    mockCreate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.crearAdministrador({ body: { name: 'Root', email: 'root@example.test', password: 'long-password-123' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Could not create administrator.' });
  });
});
