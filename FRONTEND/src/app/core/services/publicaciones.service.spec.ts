import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { environment } from '../../enviroments/enviroment';
import { PublicacionesService } from './publicaciones.service';

describe('PublicacionesService', () => {
  let service: PublicacionesService;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/publicaciones`;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(PublicacionesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // PRUEBA 1: Creacion del servicio
  it('deberia crearse el servicio', () => {
    expect(service).toBeTruthy();
  });

  // PRUEBA 2: Obtener publicaciones
  it('deberia consultar y normalizar publicaciones', () => {
    // Arrange
    const publicaciones = [
      {
        _id: '1',
        contenido: 'Hola'
      }
    ];

    // Act
    service.obtenerPublicaciones().subscribe(items => {
      expect(items[0].titulo).toBe('Hola');
    });

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('GET');

    req.flush({ publicaciones });

    // Assert
    expect(service.publicaciones()[0].id).toBe('1');
  });

  // PRUEBA 3: Filtros de publicaciones
  it('deberia enviar los filtros correctamente', () => {
    service.obtenerPublicaciones({
      q: 'web',
      categoria: 'Diseño',
      limit: 30
    }).subscribe();

    const req = httpMock.expectOne(
      r => r.url === API
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('q')).toBe('web');

    expect(req.request.params.get('categoria'))
      .toBe('Diseño');

    expect(req.request.params.get('limit')).toBe('30');

    req.flush([]);
  });

  // PRUEBA 4: Crear publicacion
  it('deberia crear una publicacion mediante POST', () => {
    const datos = new FormData();

    datos.append('contenido', 'Hola');

    service.crearPublicacion(datos).subscribe();

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(datos);

    req.flush({
      publicacion: {
        _id: '1',
        contenido: 'Hola'
      }
    });

    expect(service.publicaciones()[0].titulo)
      .toBe('Hola');
  });

  // PRUEBA 5: Respuesta vacia
  it('deberia aceptar una respuesta sin publicaciones', () => {
    service.getAll().subscribe();

    httpMock.expectOne(API).flush({});

    expect(service.publicaciones()).toEqual([]);
  });

  // PRUEBA 6: Error HTTP
  it('deberia manejar un error del servidor', () => {
    let status = 0;

    service.getAll().subscribe({
      error: err => status = err.status
    });

    httpMock.expectOne(API).flush(
      {},
      {
        status: 500,
        statusText: 'Server Error'
      }
    );

    expect(status).toBe(500);
  });
});