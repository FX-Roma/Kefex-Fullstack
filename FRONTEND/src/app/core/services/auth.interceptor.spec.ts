import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';
import { environment } from '../../enviroments/enviroment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  const url = `${environment.apiUrl}/products`;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor])
        ),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // PRUEBA 1: Agregar token
  it('deberia agregar el token Bearer a la API', () => {
    localStorage.setItem('token', 'token-prueba');

    http.get(url).subscribe();

    const req = httpMock.expectOne(url);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer token-prueba');

    req.flush({});
  });

  // PRUEBA 2: Sin token
  it('no deberia agregar Authorization si no hay token', () => {
    http.get(url).subscribe();

    const req = httpMock.expectOne(url);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush({});
  });

  // PRUEBA 3: URL externa
  it('no deberia enviar el token a una API externa', () => {
    localStorage.setItem('token', 'token-prueba');

    const externa = 'https://example.com/products';

    http.get(externa).subscribe();

    const req = httpMock.expectOne(externa);

    expect(req.request.headers.has('Authorization'))
      .toBe(false);

    req.flush({});
  });

  // PRUEBA 4: Respetar Authorization existente
  it('deberia conservar un encabezado Authorization existente', () => {
    localStorage.setItem('token', 'token-prueba');

    http.get(url, {
      headers: {
        Authorization: 'Bearer token-original'
      }
    }).subscribe();

    const req = httpMock.expectOne(url);

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer token-original');

    req.flush({});
  });

  // PRUEBA 5: Ruta relativa
  it('deberia agregar el token a rutas relativas de la API', () => {
    localStorage.setItem('token', 'token-prueba');

    http.get('/api/products').subscribe();

    const req = httpMock.expectOne('/api/products');

    expect(req.request.headers.get('Authorization'))
      .toBe('Bearer token-prueba');

    req.flush({});
  });
});
