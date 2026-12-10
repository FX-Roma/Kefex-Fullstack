import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockSave = jest.fn();
const mockFind = jest.fn();
const mockFindOne = jest.fn();
const mockFindById = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();

const mockSiteReview = jest.fn(function SiteReview(data) {
  Object.assign(this, data);
  this.save = mockSave;
});
mockSiteReview.find = mockFind;
mockSiteReview.findOne = mockFindOne;
mockSiteReview.findById = mockFindById;
mockSiteReview.findByIdAndUpdate = mockFindByIdAndUpdate;
mockSiteReview.findByIdAndDelete = mockFindByIdAndDelete;

jest.unstable_mockModule('../../src/Models/Site.model.js', () => ({
  __esModule: true,
  default: mockSiteReview,
}));

const { default: controller } = await import('../../src/Controller/Admin-sites.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const site = {
  _id: 'site-1',
  name: 'Example Store',
  officialUrl: 'https://example.test',
  logo: '',
  description: 'Sitio de pruebas',
  averageRating: 4.2,
  totalOpinions: 10,
  category: 'ecommerce',
  isFeaturedSite: true,
};

const createQuery = (value) => {
  const query = {};
  query.sort = jest.fn(() => query);
  query.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return query;
};

describe('Admin-sites.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('createSite guarda el sitio y responde 201', async () => {
    // ARRANGE
    mockSave.mockResolvedValue(site);
    const req = { body: { ...site, _id: undefined } };
    const res = createResponse();

    // ACT
    await controller.createSite(req, res);

    // ASSERT
    expect(mockSiteReview).toHaveBeenCalledWith(req.body);
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', message: 'Site created successfully', data: site });
  });

  test('createSite responde 500 si falla el guardado', async () => {
    // ARRANGE
    mockSave.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.createSite({ body: { name: 'Example Store' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Failed to create site review', error: 'DB Error' });
  });

  test('getAllSites ordena por averageRating descendente y devuelve sitios', async () => {
    // ARRANGE
    const sites = [site];
    const query = createQuery(sites);
    mockFind.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.getAllSites({}, res);

    // ASSERT
    expect(mockFind).toHaveBeenCalledTimes(1);
    expect(query.sort).toHaveBeenCalledWith({ averageRating: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', message: 'Sites retrieved successfully', data: sites });
  });

  test('getAllSites responde 500 si falla la consulta', async () => {
    // ARRANGE
    const query = createQuery(Promise.reject(new Error('DB Error')));
    mockFind.mockReturnValue(query);
    const res = createResponse();

    // ACT
    await controller.getAllSites({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Failed to retrieve sites', error: 'DB Error' });
  });

  test('getFeaturedSite devuelve el sitio destacado', async () => {
    // ARRANGE
    mockFindOne.mockResolvedValue(site);
    const res = createResponse();

    // ACT
    await controller.getFeaturedSite({}, res);

    // ASSERT
    expect(mockFindOne).toHaveBeenCalledWith({ isFeaturedSite: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', message: 'Featured site retrieved successfully', data: site });
  });

  test('getFeaturedSite responde 404 cuando no hay sitio destacado', async () => {
    // ARRANGE
    mockFindOne.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.getFeaturedSite({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'No featured site found for today' });
  });

  test('getFeaturedSite responde 500 ante un error de consulta', async () => {
    // ARRANGE
    mockFindOne.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.getFeaturedSite({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Failed to retrieve featured site', error: 'DB Error' });
  });

  test('getSiteById devuelve el sitio encontrado', async () => {
    // ARRANGE
    mockFindById.mockResolvedValue(site);
    const res = createResponse();

    // ACT
    await controller.getSiteById({ params: { id: 'site-1' } }, res);

    // ASSERT
    expect(mockFindById).toHaveBeenCalledWith('site-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', message: 'Site retrieved successfully', data: site });
  });

  test('getSiteById responde 404 cuando el sitio no existe', async () => {
    // ARRANGE
    mockFindById.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.getSiteById({ params: { id: 'missing' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Site not found' });
  });

  test('getSiteById responde 500 ante un error de consulta', async () => {
    // ARRANGE
    mockFindById.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.getSiteById({ params: { id: 'invalid' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Failed to retrieve site', error: 'DB Error' });
  });

  test('updateSite actualiza un sitio existente', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockResolvedValue(site);
    const update = { description: 'Descripción actualizada' };
    const res = createResponse();

    // ACT
    await controller.updateSite({ params: { id: 'site-1' }, body: update }, res);

    // ASSERT
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith('site-1', update, { new: true });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', message: 'Site updated successfully', data: site });
  });

  test('updateSite responde 404 cuando el sitio no existe', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.updateSite({ params: { id: 'missing' }, body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Site not found to update' });
  });

  test('updateSite responde 500 ante un error de actualización', async () => {
    // ARRANGE
    mockFindByIdAndUpdate.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.updateSite({ params: { id: 'site-1' }, body: {} }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Failed to update site', error: 'DB Error' });
  });

  test('deleteSite elimina el sitio y responde confirmación', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(site);
    const res = createResponse();

    // ACT
    await controller.deleteSite({ params: { id: 'site-1' } }, res);

    // ASSERT
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith('site-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', message: 'Site deleted successfully' });
  });

  test('deleteSite responde 404 cuando el sitio no existe', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockResolvedValue(null);
    const res = createResponse();

    // ACT
    await controller.deleteSite({ params: { id: 'missing' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Site not found to delete' });
  });

  test('deleteSite responde 500 ante un error de eliminación', async () => {
    // ARRANGE
    mockFindByIdAndDelete.mockRejectedValue(new Error('DB Error'));
    const res = createResponse();

    // ACT
    await controller.deleteSite({ params: { id: 'site-1' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ result: 'error', message: 'Failed to delete site', error: 'DB Error' });
  });
});
