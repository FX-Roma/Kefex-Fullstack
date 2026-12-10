import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockSave = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();

const MockForumOpinion = jest.fn().mockImplementation((data) => ({
  ...data,
  save: mockSave,
}));
MockForumOpinion.find = mockFind;
MockForumOpinion.findById = mockFindById;
MockForumOpinion.findByIdAndUpdate = mockFindByIdAndUpdate;
MockForumOpinion.findByIdAndDelete = mockFindByIdAndDelete;

jest.unstable_mockModule('../../src/Models/Opinion.model.js', () => ({
  __esModule: true,
  default: MockForumOpinion,
}));

const { default: controller } = await import('../../src/Controller/User-opinions.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('User-opinions.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('createOpinion responde 400 si falta title u opinion', async () => {
    // ARRANGE
    const resNoTitle = createResponse();
    const resNoOpinion = createResponse();

    // ACT
    await controller.createOpinion({ usuario: { _id: 'u1', name: 'Ana' }, body: { title: ' ', opinion: 'Texto' } }, resNoTitle);
    await controller.createOpinion({ usuario: { _id: 'u1', name: 'Ana' }, body: { title: 'Título', opinion: 123 } }, resNoOpinion);

    // ASSERT
    expect(resNoTitle.status).toHaveBeenCalledWith(400);
    expect(resNoTitle.json).toHaveBeenCalledWith({ result: 'error', message: 'title and opinion are required.' });
    expect(resNoOpinion.status).toHaveBeenCalledWith(400);
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('createOpinion guarda la opinión con autor autenticado y responde 201', async () => {
    // ARRANGE
    const saved = { _id: 'op1', title: 'Buena tienda', opinion: 'Llegó a tiempo', isUserPost: true };
    mockSave.mockResolvedValue(saved);
    const req = {
      usuario: { _id: 'u1', name: 'Ana', avatar: 'ana.png' },
      body: { title: ' Buena tienda ', opinion: ' Llegó a tiempo ', category: 'tiendas' },
    };
    const res = createResponse();

    // ACT
    await controller.createOpinion(req, res);

    // ASSERT
    expect(MockForumOpinion).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Buena tienda',
        opinion: 'Llegó a tiempo',
        author: { name: 'Ana', avatar: 'ana.png', userId: 'u1' },
        isUserPost: true,
      }),
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      result: 'success',
      message: 'Forum opinion created successfully',
      data: saved,
    });
  });

  test('createOpinion responde 500 si falla al guardar', async () => {
    // ARRANGE
    mockSave.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.createOpinion({ usuario: { _id: 'u1', name: 'Ana' }, body: { title: 'T', opinion: 'O' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      result: 'error',
      message: 'Failed to create forum opinion',
      error: 'DB Error',
    });
  });

  test('getAllOpinions retorna todas las opiniones ordenadas por fecha', async () => {
    // ARRANGE
    const opinions = [{ _id: 'op1', title: 'Opinión 1' }];
    const sort = jest.fn().mockResolvedValue(opinions);
    mockFind.mockReturnValue({ sort });
    const res = createResponse();

    // ACT
    await controller.getAllOpinions({}, res);

    // ASSERT
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      result: 'success',
      message: 'Forum opinions retrieved successfully',
      data: opinions,
    });
  });

  test('getAllOpinions responde 500 si falla la consulta', async () => {
    // ARRANGE
    mockFind.mockReturnValue({ sort: jest.fn().mockRejectedValue(new Error('DB Error')) });
    const res = createResponse();

    // ACT
    await controller.getAllOpinions({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test('getOpinionById responde 200 si existe, 404 si falta y 500 si falla', async () => {
    // ARRANGE
    const opinion = { _id: 'op1', title: 'Detalle' };
    mockFindById
      .mockResolvedValueOnce(opinion)
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('DB Error'));
    const resOk = createResponse();
    const resNotFound = createResponse();
    const resError = createResponse();

    // ACT
    await controller.getOpinionById({ params: { id: 'op1' } }, resOk);
    await controller.getOpinionById({ params: { id: 'op404' } }, resNotFound);
    await controller.getOpinionById({ params: { id: 'bad' } }, resError);

    // ASSERT
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json).toHaveBeenCalledWith({
      result: 'success',
      message: 'Forum opinion retrieved successfully',
      data: opinion,
    });
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resError.status).toHaveBeenCalledWith(500);
  });

  test('updateOpinion valida 404, 403 y actualiza campos permitidos para dueño o admin', async () => {
    // ARRANGE
    const existing = { _id: 'op1', author: { userId: { toString: () => 'u1' } } };
    const updated = { _id: 'op1', title: 'Nuevo', opinion: 'Editado', category: 'general' };
    mockFindById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(existing);
    mockFindByIdAndUpdate
      .mockResolvedValueOnce(updated)
      .mockResolvedValueOnce(null);
    const resNotFound = createResponse();
    const resForbidden = createResponse();
    const resOk = createResponse();
    const resMissingAfter = createResponse();

    // ACT
    await controller.updateOpinion({ params: { id: 'op404' }, auth: { id: 'u1', rol: 'user' }, body: {} }, resNotFound);
    await controller.updateOpinion({ params: { id: 'op1' }, auth: { id: 'u2', rol: 'user' }, body: {} }, resForbidden);
    await controller.updateOpinion(
      { params: { id: 'op1' }, auth: { id: 'u1', rol: 'user' }, body: { title: ' Nuevo ', opinion: ' Editado ', category: 'general' } },
      resOk,
    );
    await controller.updateOpinion({ params: { id: 'op1' }, auth: { id: 'admin1', rol: 'admin' }, body: { title: 'X' } }, resMissingAfter);

    // ASSERT
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resForbidden.status).toHaveBeenCalledWith(403);
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      'op1',
      { title: 'Nuevo', opinion: 'Editado', category: 'general' },
      { new: true, runValidators: true },
    );
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resMissingAfter.status).toHaveBeenCalledWith(404);
  });

  test('updateOpinion responde 500 si falla la base de datos', async () => {
    // ARRANGE
    mockFindById.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.updateOpinion({ params: { id: 'op1' }, auth: { id: 'u1' }, body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test('deleteOpinion responde 200 si elimina, 404 si no existe y 500 si falla', async () => {
    // ARRANGE
    mockFindByIdAndDelete
      .mockResolvedValueOnce({ _id: 'op1' })
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('DB Error'));
    const resOk = createResponse();
    const resNotFound = createResponse();
    const resError = createResponse();

    // ACT
    await controller.deleteOpinion({ params: { id: 'op1' } }, resOk);
    await controller.deleteOpinion({ params: { id: 'op404' } }, resNotFound);
    await controller.deleteOpinion({ params: { id: 'bad' } }, resError);

    // ASSERT
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json).toHaveBeenCalledWith({
      result: 'success',
      message: 'Forum opinion deleted successfully',
    });
    expect(resNotFound.status).toHaveBeenCalledWith(404);
    expect(resError.status).toHaveBeenCalledWith(500);
  });
});
