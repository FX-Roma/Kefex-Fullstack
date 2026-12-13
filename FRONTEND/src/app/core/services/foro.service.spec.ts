import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { environment } from '../../enviroments/enviroment';
import { ForoService } from './foro.service';

describe('ForoService', () => {
  let service: ForoService;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/opinions`;
  const COMMENTS = `${environment.apiUrl}/comments`;

  const hilo = {
    _id: '1',
    title: 'Hola',
    opinion: 'Prueba',
    category: 'technology'
  };

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(ForoService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // PRUEBA 1: Creacion
  it('deberia crearse el servicio', () => {
    expect(service).toBeTruthy();
  });

  // PRUEBA 2: Obtener hilos
  it('deberia obtener los hilos del foro', () => {
    service.obtenerHilos().subscribe(items => {
      expect(items[0].titulo).toBe('Hola');
      expect(items[0].votosCount).toBe(0);
    });

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('GET');

    req.flush({
      data: [hilo]
    });
  });

  // PRUEBA 3: Crear hilo
  it('deberia crear un hilo y mapear su categoria', () => {
    service.crearHilo({
      titulo: 'Hola',
      contenido: 'Prueba',
      categoria: 'Diseño'
    }).subscribe(item => {
      expect(item.id).toBe('1');
    });

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('POST');

    expect(req.request.body.category)
      .toBe('technology');

    req.flush({
      data: hilo
    });
  });

  // PRUEBA 4: Obtener comentarios
  it('deberia consultar los comentarios de un hilo', () => {
    service.obtenerComentarios('1').subscribe(items => {
      expect(items[0].contenido).toBe('Hola');
    });

    const req = httpMock.expectOne(r =>
      r.url === COMMENTS &&
      r.params.get('opinionId') === '1'
    );

    expect(req.request.method).toBe('GET');

    req.flush({
      data: [
        {
          _id: 'c1',
          texto: 'Hola'
        }
      ]
    });
  });

  // PRUEBA 5: Agregar comentario
  it('deberia agregar un comentario mediante POST', () => {
    service.agregarComentario('1', 'Hola')
      .subscribe(item => {
        expect(item.contenido).toBe('Hola');
      });

    const req = httpMock.expectOne(COMMENTS);

    expect(req.request.method).toBe('POST');

    expect(req.request.body).toEqual({
      opinionId: '1',
      texto: 'Hola'
    });

    req.flush({
      data: {
        _id: 'c1',
        texto: 'Hola'
      }
    });
  });
});