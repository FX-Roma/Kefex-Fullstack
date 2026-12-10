import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockCreate = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();

jest.unstable_mockModule('../../src/Models/CommentForYou.model.js', () => ({
  __esModule: true,
  default: {
    create: mockCreate,
    find: mockFind,
    findById: mockFindById,
  },
}));

const { default: controller } = await import('../../src/Controller/User-comments-for-you.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createSortQuery = (value) => ({
  sort: jest.fn(() => Promise.resolve(value)),
});

describe('User-comments-for-you.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('createComment responde 400 si texto está vacío o no es string', async () => {
    // ARRANGE
    const resEmpty = createResponse();
    const resNonString = createResponse();

    // ACT
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { texto: '   ' } }, resEmpty);
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { texto: 123 } }, resNonString);

    // ASSERT
    expect(resEmpty.status).toHaveBeenCalledWith(400);
    expect(resEmpty.json).toHaveBeenCalledWith({ result: 'error', message: 'texto is required.' });
    expect(resNonString.status).toHaveBeenCalledWith(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('createComment crea el comentario con autor autenticado y responde 201', async () => {
    // ARRANGE
    const saved = { _id: 'c1', texto: 'Gran reseña', publicacion: 'p1' };
    mockCreate.mockResolvedValue(saved);
    const req = {
      usuario: { _id: 'u1', name: 'Ana', avatar: 'ana.png' },
      body: { texto: ' Gran reseña ', publicacion: 'p1' },
    };
    const res = createResponse();

    // ACT
    await controller.createComment(req, res);

    // ASSERT
    expect(mockCreate).toHaveBeenCalledWith({
      autor: { nombre: 'Ana', avatar: 'ana.png', usuarioId: 'u1' },
      texto: 'Gran reseña',
      publicacion: 'p1',
      opinion: null,
      producto: null,
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ result: 'fine', data: saved });
  });

  test('createComment responde 400 si falla la persistencia', async () => {
    // ARRANGE
    mockCreate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { texto: 'Hola' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Could not create comment.' });
  });

  test('readAllComments aplica filtros opcionales de query y ordena descendente', async () => {
    // ARRANGE
    const comments = [{ _id: 'c1', texto: 'Buena' }];
    const q = createSortQuery(comments);
    mockFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await controller.readAllComments({ query: { publicacion: 'p1', opinion: 'o1' } }, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledWith({ publicacion: 'p1', opinion: 'o1' });
    expect(q.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'fine', data: comments });
  });

  test('readAllComments responde 500 si falla la consulta', async () => {
    // ARRANGE
    mockFind.mockReturnValue({ sort: jest.fn().mockRejectedValue(new Error('DB Error')) });
    const res = createResponse();

    // ACT
    await controller.readAllComments({ query: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Could not read comments.' });
  });

  test('readCommentByID retorna 200 si existe, 404 si falta y 400 si falla el ID', async () => {
    // ARRANGE
    const comment = { _id: 'c1', texto: 'Detalle' };
    mockFindById
      .mockResolvedValueOnce(comment)
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('CastError'));
    const resOk = createResponse();
    const resNotFound = createResponse();
    const resInvalid = createResponse();

    // ACT
    await controller.readCommentByID({ params: { id: 'c1' } }, resOk);
    await controller.readCommentByID({ params: { id: 'c404' } }, resNotFound);
    await controller.readCommentByID({ params: { id: 'bad' } }, resInvalid);

    // ASSERT
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json).toHaveBeenCalledWith({ result: 'fine', data: comment });
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resInvalid.status).toHaveBeenCalledWith(400);
  });

  test('updateComment valida existencia, ownership, texto vacío y actualiza correctamente', async () => {
    // ARRANGE
    const owned = {
      _id: 'c1',
      autor: { usuarioId: { toString: () => 'u1' } },
      texto: 'Viejo',
      save: jest.fn().mockResolvedValue(true),
    };
    const other = {
      _id: 'c2',
      autor: { usuarioId: { toString: () => 'u2' } },
      texto: 'Ajeno',
      save: jest.fn(),
    };
    mockFindById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(other)
      .mockResolvedValueOnce(owned)
      .mockResolvedValueOnce(owned);
    const resNotFound = createResponse();
    const resForbidden = createResponse();
    const resEmpty = createResponse();
    const resOk = createResponse();

    // ACT
    await controller.updateComment({ params: { id: 'c404' }, auth: { id: 'u1', rol: 'user' }, body: { texto: 'x' } }, resNotFound);
    await controller.updateComment({ params: { id: 'c2' }, auth: { id: 'u1', rol: 'user' }, body: { texto: 'x' } }, resForbidden);
    await controller.updateComment({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' }, body: { texto: '  ' } }, resEmpty);
    await controller.updateComment({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' }, body: { texto: ' Nuevo ' } }, resOk);

    // ASSERT
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(resEmpty.status).toHaveBeenCalledWith(400);
    expect(owned.texto).toBe('Nuevo');
    expect(owned.save).toHaveBeenCalled();
    expect(resOk.status).toHaveBeenCalledWith(200);
  });

  test('updateComment responde 400 si ocurre error al guardar', async () => {
    // ARRANGE
    mockFindById.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.updateComment({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' }, body: { texto: 'x' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Could not update comment.' });
  });

  test('deleteCommentByID valida 404, 403, permite dueño/admin y maneja error 400', async () => {
    // ARRANGE
    const owned = {
      _id: 'c1',
      autor: { usuarioId: { toString: () => 'u1' } },
      deleteOne: jest.fn().mockResolvedValue(true),
    };
    const other = {
      _id: 'c2',
      autor: { usuarioId: { toString: () => 'u2' } },
      deleteOne: jest.fn().mockResolvedValue(true),
    };
    mockFindById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(other)
      .mockResolvedValueOnce(owned)
      .mockResolvedValueOnce(other)
      .mockRejectedValueOnce(new Error('DB Error'));
    const resNotFound = createResponse();
    const resForbidden = createResponse();
    const resOwner = createResponse();
    const resAdmin = createResponse();
    const resError = createResponse();

    // ACT
    await controller.deleteCommentByID({ params: { id: 'c404' }, auth: { id: 'u1', rol: 'user' } }, resNotFound);
    await controller.deleteCommentByID({ params: { id: 'c2' }, auth: { id: 'u1', rol: 'user' } }, resForbidden);
    await controller.deleteCommentByID({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' } }, resOwner);
    await controller.deleteCommentByID({ params: { id: 'c2' }, auth: { id: 'admin1', rol: 'admin' } }, resAdmin);
    await controller.deleteCommentByID({ params: { id: 'bad' }, auth: { id: 'u1', rol: 'user' } }, resError);

    // ASSERT
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(resOwner.status).toHaveBeenCalledWith(200);
    expect(resAdmin.status).toHaveBeenCalledWith(200);
    expect(resError.status).toHaveBeenCalledWith(400);
  });
});
