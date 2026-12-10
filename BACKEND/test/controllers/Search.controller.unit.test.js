import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockOpinionFind = jest.fn();
const mockSiteFind = jest.fn();
const mockProductFind = jest.fn();
const mockHistoryFind = jest.fn();
const mockHistoryFindOneAndUpdate = jest.fn();

jest.unstable_mockModule('../../src/Models/Opinion.model.js', () => ({
  __esModule: true,
  default: { find: mockOpinionFind },
}));

jest.unstable_mockModule('../../src/Models/Site.model.js', () => ({
  __esModule: true,
  default: { find: mockSiteFind },
}));

jest.unstable_mockModule('../../src/Models/Product.model.js', () => ({
  __esModule: true,
  default: { find: mockProductFind },
}));

jest.unstable_mockModule('../../src/Models/SearchHistory.model.js', () => ({
  __esModule: true,
  default: {
    find: mockHistoryFind,
    findOneAndUpdate: mockHistoryFindOneAndUpdate,
  },
}));

const { default: controller } = await import('../../src/Controller/Search.controller.js');

const createResponse = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createLimitQuery = (value) => ({
  limit: jest.fn(() => Promise.resolve(value)),
});

const createSortQuery = (value) => ({
  sort: jest.fn(() => Promise.resolve(value)),
});

const createTrendingQuery = (value) => {
  const q = {};
  q.sort = jest.fn(() => q);
  q.limit = jest.fn(() => Promise.resolve(value));
  return q;
};

describe('Search.controller — unit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHistoryFindOneAndUpdate.mockReturnValue({
      exec: jest.fn(() => Promise.resolve({})),
    });
  });

  test('globalSearch responde vacío con totalResults 0 si q no existe o está en blanco', async () => {
    // ARRANGE
    const resMissing = createResponse();
    const resBlank = createResponse();

    // ACT
    await controller.globalSearch({ query: {} }, resMissing);
    await controller.globalSearch({ query: { q: '   ' } }, resBlank);

    // ASSERT
    expect(resMissing.status).toHaveBeenCalledWith(200);
    expect(resMissing.json).toHaveBeenCalledWith({
      result: 'success',
      query: '',
      totalResults: 0,
      data: { opinions: [], sites: [], products: [] },
    });
    expect(resBlank.status).toHaveBeenCalledWith(200);
    expect(mockOpinionFind).not.toHaveBeenCalled();
    expect(mockHistoryFindOneAndUpdate).not.toHaveBeenCalled();
  });

  test('globalSearch busca en opiniones, sitios y productos con límites y registra historial', async () => {
    // ARRANGE
    const opinions = [{ _id: 'o1', title: 'Apple Store' }];
    const sites = [{ _id: 's1', name: 'apple.com' }];
    const products = [{ _id: 'p1', nombre: 'AirPods' }];
    mockOpinionFind.mockReturnValue(createLimitQuery(opinions));
    mockSiteFind.mockReturnValue(createLimitQuery(sites));
    mockProductFind.mockReturnValue(createLimitQuery(products));
    const res = createResponse();

    // ACT
    await controller.globalSearch({ query: { q: '  apple.com+  ' } }, res);

    // ASSERT
    expect(mockHistoryFindOneAndUpdate).toHaveBeenCalledWith(
      { query: 'apple.com+' },
      expect.objectContaining({ $inc: { searchCount: 1 } }),
      { upsert: true, new: true },
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      result: 'success',
      query: 'apple.com+',
      totalResults: 3,
      data: { opinions, sites, products },
    });
  });

  test('globalSearch ignora fallos asíncronos de SearchHistory sin bloquear la respuesta', async () => {
    // ARRANGE
    mockHistoryFindOneAndUpdate.mockReturnValue({
      exec: jest.fn(() => Promise.reject(new Error('History Error'))),
    });
    mockOpinionFind.mockReturnValue(createLimitQuery([]));
    mockSiteFind.mockReturnValue(createLimitQuery([]));
    mockProductFind.mockReturnValue(createLimitQuery([]));
    const res = createResponse();

    // ACT
    await controller.globalSearch({ query: { q: 'kefex' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      result: 'success',
      query: 'kefex',
      totalResults: 0,
      data: { opinions: [], sites: [], products: [] },
    });
  });

  test('globalSearch responde 500 si falla alguna consulta de búsqueda', async () => {
    // ARRANGE
    mockOpinionFind.mockReturnValue({ limit: jest.fn().mockRejectedValue(new Error('DB Error')) });
    mockSiteFind.mockReturnValue(createLimitQuery([]));
    mockProductFind.mockReturnValue(createLimitQuery([]));
    const res = createResponse();

    // ACT
    await controller.globalSearch({ query: { q: 'kefex' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      result: 'error',
      message: 'An error occurred while executing the global search',
      error: 'DB Error',
    });
  });

  test('getTrendingSearches retorna las 5 búsquedas más frecuentes', async () => {
    // ARRANGE
    const trending = [{ query: 'apple', searchCount: 15 }];
    const q = createTrendingQuery(trending);
    mockHistoryFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await controller.getTrendingSearches({}, res);

    // ASSERT
    expect(q.sort).toHaveBeenCalledWith({ searchCount: -1 });
    expect(q.limit).toHaveBeenCalledWith(5);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ result: 'success', data: trending });
  });

  test('getTrendingSearches responde 500 si falla la base de datos', async () => {
    // ARRANGE
    const q = { sort: jest.fn(), limit: jest.fn().mockRejectedValue(new Error('DB Error')) };
    q.sort.mockReturnValue(q);
    mockHistoryFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await controller.getTrendingSearches({}, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      result: 'error',
      message: 'Failed to retrieve trending searches',
      error: 'DB Error',
    });
  });

  test('getOpinionsByCategory filtra por categoría en minúsculas y ordena por fecha', async () => {
    // ARRANGE
    const opinions = [{ _id: 'o1', category: 'tecnologia' }];
    const q = createSortQuery(opinions);
    mockOpinionFind.mockReturnValue(q);
    const res = createResponse();

    // ACT
    await controller.getOpinionsByCategory({ params: { categoryName: 'Tecnologia' } }, res);

    // ASSERT
    expect(mockOpinionFind).toHaveBeenCalledWith({ category: 'tecnologia' });
    expect(q.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      result: 'success',
      category: 'Tecnologia',
      totalResults: 1,
      data: opinions,
    });
  });

  test('getOpinionsByCategory responde 500 si falla la consulta', async () => {
    // ARRANGE
    mockOpinionFind.mockReturnValue({ sort: jest.fn().mockRejectedValue(new Error('DB Error')) });
    const res = createResponse();

    // ACT
    await controller.getOpinionsByCategory({ params: { categoryName: 'moda' } }, res);

    // ASSERT
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      result: 'error',
      message: 'Failed to retrieve opinions by category',
      error: 'DB Error',
    });
  });
});
