import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockCommentCreate = jest.fn();
const mockCommentFind = jest.fn();
const mockCommentFindById = jest.fn();
const mockOpinionFindById = jest.fn();
const mockOpinionFindByIdAndUpdate = jest.fn();

jest.unstable_mockModule('../../src/Models/Comment.model.js', () => ({
  __esModule: true,
  default: {
    create: mockCommentCreate,
    find: mockCommentFind,
    findById: mockCommentFindById,
  },
}));

jest.unstable_mockModule('../../src/Models/Opinion.model.js', () => ({
  __esModule: true,
  default: {
    findById: mockOpinionFindById,
    findByIdAndUpdate: mockOpinionFindByIdAndUpdate,
  },
}));

const { default: controller } = await import('../../src/Controller/User-comments.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createListQuery = (value) => {
  const q = {};
  q.sort = jest.fn(() => q);
  q.lean = jest.fn(() => Promise.resolve(value));
  return q;
};

const createFindByIdQuery = (value) => ({
  lean: jest.fn(() => Promise.resolve(value)),
  then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
});

describe('User-comments.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('createComment responde 400 si falta opinionId o texto', async () => {
    // ARRANGE
    const resNoOpinion = createResponse();
    const resNoTexto = createResponse();

    // ACT
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { texto: 'Hola' } }, resNoOpinion);
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { opinionId: 'op1', texto: '  ' } }, resNoTexto);

    // ASSERT
    expect(resNoOpinion.status).toHaveBeenCalledWith(400);
    expect(resNoOpinion.json).toHaveBeenCalledWith({ result: 'error', message: 'opinionId and texto are required.' });
    expect(resNoTexto.status).toHaveBeenCalledWith(400);
    expect(mockOpinionFindById).not.toHaveBeenCalled();
  });

  test('createComment responde 404 si la discusión no existe', async () => {
    // ARRANGE
    mockOpinionFindById.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { opinionId: 'op404', texto: 'Hola' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Discussion not found.' });
    expect(mockCommentCreate).not.toHaveBeenCalled();
  });

  test('createComment crea comentario, incrementa commentsCount y responde 201', async () => {
    // ARRANGE
    const opinion = { _id: 'op1', commentsCount: 2, save: jest.fn().mockResolvedValue(true) };
    const comment = { _id: 'c1', opinion: 'op1', texto: 'Buen aporte' };
    mockOpinionFindById.mockResolvedValue(opinion);
    mockCommentCreate.mockResolvedValue(comment);
    const req = {
      usuario: { _id: 'u1', name: 'Ana', avatar: '' },
      body: { opinionId: 'op1', texto: ' Buen aporte ' },
    };
    const res = createResponse();

    // ACT
    await controller.createComment(req, res);

    // ASSERT
    expect(mockCommentCreate).toHaveBeenCalledWith({
      opinion: 'op1',
      texto: 'Buen aporte',
      autor: { nombre: 'Ana', avatar: '', usuarioId: 'u1' },
    });
    expect(opinion.commentsCount).toBe(3);
    expect(opinion.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ result: 'fine', message: 'Comentario creado.', data: comment });
  });

  test('createComment responde 400 si falla la persistencia', async () => {
    // ARRANGE
    mockOpinionFindById.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.createComment({ usuario: { _id: 'u1', name: 'Ana' }, body: { opinionId: 'op1', texto: 'Hola' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'No fue posible crear el comentario.' });
  });

  test('readAllComments filtra por opinionId si se envía y lista sin filtro si se omite', async () => {
    // ARRANGE
    const comments = [{ _id: 'c1', texto: 'Uno' }];
    mockCommentFind.mockReturnValueOnce(createListQuery(comments)).mockReturnValueOnce(createListQuery(comments));
    const resFiltered = createResponse();
    const resAll = createResponse();

    // ACT
    await controller.readAllComments({ query: { opinionId: 'op1' } }, resFiltered);
    await controller.readAllComments({ query: {} }, resAll);

    // ASSERT
    expect(mockCommentFind).toHaveBeenNthCalledWith(1, { opinion: 'op1' });
    expect(mockCommentFind).toHaveBeenNthCalledWith(2, {});
    expect(resFiltered.status).toHaveBeenCalledWith(200);
    expect(resAll.status).toHaveBeenCalledWith(200);
  });

  test('readAllComments responde 500 si falla la consulta', async () => {
    // ARRANGE
    const q = createListQuery([]);
    q.lean.mockRejectedValue(new Error('DB Error'));
    mockCommentFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await controller.readAllComments({ query: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test('readCommentByID retorna 200 si existe, 404 si falta y 400 si ID es inválido', async () => {
    // ARRANGE
    const comment = { _id: 'c1', texto: 'Detalle' };
    mockCommentFindById
      .mockReturnValueOnce(createFindByIdQuery(comment))
      .mockReturnValueOnce(createFindByIdQuery(null))
      .mockReturnValueOnce({ lean: jest.fn().mockRejectedValue(new Error('CastError')) });
    const resOk = createResponse();
    const resNotFound = createResponse();
    const resInvalid = createResponse();

    // ACT
    await controller.readCommentByID({ params: { id: 'c1' } }, resOk);
    await controller.readCommentByID({ params: { id: 'c404' } }, resNotFound);
    await controller.readCommentByID({ params: { id: 'bad' } }, resInvalid);

    // ASSERT
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resInvalid.status).toHaveBeenCalledWith(400);
  });

  test('updateComment valida 404, 403, texto vacío, actualiza y maneja error 400', async () => {
    // ARRANGE
    const other = { _id: 'c2', autor: { usuarioId: { toString: () => 'u2' } }, save: jest.fn() };
    const own = {
      _id: 'c1',
      autor: { usuarioId: { toString: () => 'u1' } },
      texto: 'Antes',
      save: jest.fn().mockResolvedValue(true),
    };
    mockCommentFindById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(other)
      .mockResolvedValueOnce(own)
      .mockResolvedValueOnce(own)
      .mockRejectedValueOnce(new Error('DB Error'));
    const resNotFound = createResponse();
    const resForbidden = createResponse();
    const resEmpty = createResponse();
    const resOk = createResponse();
    const resError = createResponse();

    // ACT
    await controller.updateComment({ params: { id: 'c404' }, auth: { id: 'u1', rol: 'user' }, body: { texto: 'x' } }, resNotFound);
    await controller.updateComment({ params: { id: 'c2' }, auth: { id: 'u1', rol: 'user' }, body: { texto: 'x' } }, resForbidden);
    await controller.updateComment({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' }, body: { texto: '  ' } }, resEmpty);
    await controller.updateComment({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' }, body: { texto: ' Después ' } }, resOk);
    await controller.updateComment({ params: { id: 'bad' }, auth: { id: 'u1', rol: 'user' }, body: { texto: 'x' } }, resError);

    // ASSERT
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(resEmpty.status).toHaveBeenCalledWith(400);
    expect(own.texto).toBe('Después');
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resError.status).toHaveBeenCalledWith(400);
  });

  test('deleteCommentByID valida 404, 403, decrementa commentsCount y maneja error 400', async () => {
    // ARRANGE
    const other = { _id: 'c2', opinion: 'op1', autor: { usuarioId: { toString: () => 'u2' } }, deleteOne: jest.fn() };
    const own = {
      _id: 'c1',
      opinion: 'op1',
      autor: { usuarioId: { toString: () => 'u1' } },
      deleteOne: jest.fn().mockResolvedValue(true),
    };
    mockCommentFindById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(other)
      .mockResolvedValueOnce(own)
      .mockRejectedValueOnce(new Error('DB Error'));
    mockOpinionFindByIdAndUpdate.mockResolvedValue({});
    const resNotFound = createResponse();
    const resForbidden = createResponse();
    const resOk = createResponse();
    const resError = createResponse();

    // ACT
    await controller.deleteCommentByID({ params: { id: 'c404' }, auth: { id: 'u1', rol: 'user' } }, resNotFound);
    await controller.deleteCommentByID({ params: { id: 'c2' }, auth: { id: 'u1', rol: 'user' } }, resForbidden);
    await controller.deleteCommentByID({ params: { id: 'c1' }, auth: { id: 'u1', rol: 'user' } }, resOk);
    await controller.deleteCommentByID({ params: { id: 'bad' }, auth: { id: 'u1', rol: 'user' } }, resError);

    // ASSERT
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(own.deleteOne).toHaveBeenCalled();
    expect(mockOpinionFindByIdAndUpdate).toHaveBeenCalledWith('op1', { $inc: { commentsCount: -1 } });
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resError.status).toHaveBeenCalledWith(400);
  });
});
