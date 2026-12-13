import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { environment } from '../../enviroments/enviroment';
import { FavoritosService } from './favoritos.service';

describe('FavoritosService', () => {
  let service: FavoritosService;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/favoritos`;

  const publicacion = {
    id: '1',
    titulo: 'Diseño',
    descripcion: 'Publicacion de prueba',
    imagenUrl: '',
    categoria: 'General',
    autor: {
      id: '1',
      nombre: 'Ana',
      avatarUrl: '',
      username: 'ana'
    },
    likesCount: 2,
    fechaCreacion: ''
  };

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(FavoritosService);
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

  // PRUEBA 2: Cargar favoritos
  it('deberia cargar las publicaciones favoritas', () => {
    service.cargarFavoritos();

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('GET');

    req.flush({
      favoritos: [
        {
          _id: 'f1',
          publicacion: {
            _id: '1',
            contenido: 'Hola'
          }
        },
        {
          _id: 'f2',
          publicacion: null
        }
      ]
    });

    expect(service.favoritos().length).toBe(1);

    expect(service.favoritos()[0].favoriteId)
      .toBe('f1');
  });

  // PRUEBA 3: Agregar favorito
  it('deberia agregar y guardar un favorito', () => {
    service.toggleFavorito(publicacion).subscribe();

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('POST');

    expect(req.request.body).toEqual({
      publicacionId: '1'
    });

    req.flush({
      favorito: {
        _id: 'f1'
      }
    });

    expect(service.favoritos()[0].esFavorito)
      .toBe(true);

    const guardados = JSON.parse(
      localStorage.getItem('kefex_favoritos')!
    );

    expect(guardados[0].favoriteId).toBe('f1');
  });

  // PRUEBA 4: Eliminar favorito
  it('deberia eliminar una publicacion favorita', () => {
    service.favoritos.set([
      {
        ...publicacion,
        favoriteId: 'f1'
      }
    ]);

    service.toggleFavorito(publicacion).subscribe();

    const req = httpMock.expectOne(`${API}/f1`);

    expect(req.request.method).toBe('DELETE');

    req.flush({});

    expect(service.favoritos()).toEqual([]);
  });

  // PRUEBA 5: Recuperacion local
  it('deberia recuperar favoritos locales si falla la API', () => {
    localStorage.setItem(
      'kefex_favoritos',
      JSON.stringify([publicacion])
    );

    service.cargarFavoritos();

    httpMock.expectOne(API).flush(
      {},
      {
        status: 500,
        statusText: 'Server Error'
      }
    );

    expect(service.favoritos())
      .toEqual([publicacion]);
  });
});