import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockSiteSave = jest.fn();
const mockSiteFind = jest.fn();
const mockSiteFindOne = jest.fn();
const mockSiteFindById = jest.fn();
const mockSiteFindByIdAndUpdate = jest.fn();
const mockSiteFindByIdAndDelete = jest.fn();
const mockUserFindById = jest.fn();

const mockSiteReview = jest.fn(function SiteReview(data) {
  Object.assign(this, data);
  this.save = mockSiteSave;
});
mockSiteReview.find = mockSiteFind;
mockSiteReview.findOne = mockSiteFindOne;
mockSiteReview.findById = mockSiteFindById;
mockSiteReview.findByIdAndUpdate = mockSiteFindByIdAndUpdate;
mockSiteReview.findByIdAndDelete = mockSiteFindByIdAndDelete;

jest.unstable_mockModule('../../src/Models/Site.model.js', () => ({ __esModule: true, default: mockSiteReview }));
jest.unstable_mockModule('../../src/Models/User.model.js', () => ({
  __esModule: true,
  default: { findById: mockUserFindById },
}));

process.env.NODE_ENV = 'test';
process.env.POSTMAN_AUTH_BYPASS = 'false';
process.env.JWT_SECRET = 'kefex-admin-sites-integration-secret';

const { default: app } = await import('../../src/server.js');

const admin = { _id: 'admin-1', rol: 'admin', estado: 'activo', name: 'Admin' };
const member = { _id: 'member-1', rol: 'user', estado: 'activo', name: 'Member' };
const authUsers = { [admin._id]: admin, [member._id]: member };
const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '5m' });
const createQuery = (value) => {
  const query = {};
  query.select = jest.fn(() => query);
  query.sort = jest.fn(() => query);
  query.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return query;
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

describe('Admin-sites routes — HTTP integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindById.mockImplementation((id) => createQuery(authUsers[id] || null));
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.POSTMAN_AUTH_BYPASS;
  });

  test('GET collection is public, sorted by rating and returns JSON', async () => {
    // ARRANGE
    const query = createQuery([site]);
    mockSiteFind.mockReturnValue(query);

    // ACT
    const response = await request(app).get('/api/sites');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ result: 'success', message: 'Sites retrieved successfully', data: [site] });
    expect(query.sort).toHaveBeenCalledWith({ averageRating: -1 });
  });

  test('GET featured is public and returns the featured site', async () => {
    // ARRANGE
    mockSiteFindOne.mockResolvedValue(site);

    // ACT
    const response = await request(app).get('/api/sites/featured');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ result: 'success', message: 'Featured site retrieved successfully', data: site });
    expect(mockSiteFindOne).toHaveBeenCalledWith({ isFeaturedSite: true });
  });

  test('GET featured is public and returns 404 when there is no featured site', async () => {
    // ARRANGE
    mockSiteFindOne.mockResolvedValue(null);

    // ACT
    const response = await request(app).get('/api/sites/featured');

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ result: 'error', message: 'No featured site found for today' });
    expect(mockSiteFindOne).toHaveBeenCalledWith({ isFeaturedSite: true });
  });

  test('GET detail is public and returns the requested site', async () => {
    // ARRANGE
    mockSiteFindById.mockResolvedValue(site);

    // ACT
    const response = await request(app).get('/api/sites/site-1');

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ result: 'success', message: 'Site retrieved successfully', data: site });
    expect(mockSiteFindById).toHaveBeenCalledWith('site-1');
  });

  test('POST rejects requests without a token', async () => {
    // ARRANGE

    // ACT
    const response = await request(app).post('/api/sites').send({ name: 'Example Store' });

    // ASSERT
    expect(response.status).toBe(401);
    expect(mockSiteSave).not.toHaveBeenCalled();
  });

  test('POST rejects a normal user role', async () => {
    // ARRANGE
    const token = tokenFor(member._id);

    // ACT
    const response = await request(app)
      .post('/api/sites')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Example Store' });

    // ASSERT
    expect(response.status).toBe(403);
    expect(mockSiteSave).not.toHaveBeenCalled();
  });

  test('POST allows an administrator to create a site review', async () => {
    // ARRANGE
    mockSiteSave.mockResolvedValue(site);
    const token = tokenFor(admin._id);
    const payload = {
      name: 'Example Store',
      officialUrl: 'https://example.test',
      description: 'Sitio de pruebas',
      category: 'ecommerce',
    };

    // ACT
    const response = await request(app)
      .post('/api/sites')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    // ASSERT
    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ result: 'success', message: 'Site created successfully', data: site });
    expect(mockSiteReview).toHaveBeenCalledWith(payload);
  });

  test('PUT allows an administrator to update a site', async () => {
    // ARRANGE
    mockSiteFindByIdAndUpdate.mockResolvedValue({ ...site, description: 'Actualizado' });
    const token = tokenFor(admin._id);
    const update = { description: 'Actualizado' };

    // ACT
    const response = await request(app)
      .put('/api/sites/site-1')
      .set('Authorization', `Bearer ${token}`)
      .send(update);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body.data.description).toBe('Actualizado');
    expect(mockSiteFindByIdAndUpdate).toHaveBeenCalledWith('site-1', update, { new: true });
  });

  test('PUT returns 404 when an administrator updates a missing site', async () => {
    // ARRANGE
    mockSiteFindByIdAndUpdate.mockResolvedValue(null);
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .put('/api/sites/missing')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Actualizado' });

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Site not found to update');
  });

  test('DELETE allows an administrator to delete a site', async () => {
    // ARRANGE
    mockSiteFindByIdAndDelete.mockResolvedValue(site);
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .delete('/api/sites/site-1')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ result: 'success', message: 'Site deleted successfully' });
    expect(mockSiteFindByIdAndDelete).toHaveBeenCalledWith('site-1');
  });

  test('DELETE returns 404 when an administrator deletes a missing site', async () => {
    // ARRANGE
    mockSiteFindByIdAndDelete.mockResolvedValue(null);
    const token = tokenFor(admin._id);

    // ACT
    const response = await request(app)
      .delete('/api/sites/missing')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT
    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Site not found to delete');
  });
});
