import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';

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

const { default: app } = await import('../../src/server.js');

describe('Search.routes — integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHistoryFindOneAndUpdate.mockReturnValue({
      exec: jest.fn(() => Promise.resolve({})),
    });
  });

  test('GET /api/search sin query retorna estructura vacía con 200', async () => {
    // ARRANGE

    // ACT
    const response = await request(app).get('/api/search');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      result: 'success',
      query: '',
      totalResults: 0,
      data: { opinions: [], sites: [], products: [] },
    });
  });

  test('GET /api/search?q=apple ejecuta búsqueda global combinada', async () => {
    // ARRANGE
    const opinions = [{ _id: 'o1', title: 'Reseña Apple' }];
    const sites = [{ _id: 's1', name: 'apple.com' }];
    const products = [{ _id: 'p1', nombre: 'MacBook' }];
    mockOpinionFind.mockReturnValue({ limit: jest.fn().mockResolvedValue(opinions) });
    mockSiteFind.mockReturnValue({ limit: jest.fn().mockResolvedValue(sites) });
    mockProductFind.mockReturnValue({ limit: jest.fn().mockResolvedValue(products) });

    // ACT
    const response = await request(app).get('/api/search?q=apple');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body.totalResults).toBe(3);
    expect(response.body.data).toEqual({ opinions, sites, products });
  });

  test('GET /api/search/trending devuelve las búsquedas en tendencia', async () => {
    // ARRANGE
    const trending = [{ query: 'mercadolibre', searchCount: 20 }];
    const q = { sort: jest.fn(), limit: jest.fn().mockResolvedValue(trending) };
    q.sort.mockReturnValue(q);
    mockHistoryFind.mockReturnValue(q);

    // ACT
    const response = await request(app).get('/api/search/trending');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ result: 'success', data: trending });
  });

  test('GET /api/search/category/:categoryName filtra opiniones por categoría', async () => {
    // ARRANGE
    const opinions = [{ _id: 'o1', category: 'electronica' }];
    mockOpinionFind.mockReturnValue({ sort: jest.fn().mockResolvedValue(opinions) });

    // ACT
    const response = await request(app).get('/api/search/category/Electronica');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      result: 'success',
      category: 'Electronica',
      totalResults: 1,
      data: opinions,
    });
  });
});
