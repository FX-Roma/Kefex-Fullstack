import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../core/services/auth.service';
import { HomeComponent } from './home';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { FavoritosService } from '../../core/services/favoritos.service';

describe('HomeComponent', () => {
  let component: HomeComponent;

  const publicacion = {
    id: '1',
    titulo: 'Diseño',
    descripcion: 'Prueba',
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

  const publicaciones = [
    publicacion,
    {
      ...publicacion,
      id: '2',
      likesCount: 10
    }
  ];

  const publicacionesMock = {
    publicaciones: signal(publicaciones),
    obtenerPublicaciones: vi.fn()
  };

  const favoritosMock = {
    cargarFavoritos: vi.fn()
  };

  const authMock = {
    isAuthenticated: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    publicacionesMock.publicaciones.set(publicaciones);

    authMock.isAuthenticated.mockReturnValue(true);

    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(of(publicaciones));

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        {
          provide: PublicacionesService,
          useValue: publicacionesMock
        },
        {
          provide: FavoritosService,
          useValue: favoritosMock
        },
        {
          provide: AuthService,
          useValue: authMock
        }
      ]
    }).overrideComponent(HomeComponent, {
      set: {
        template: ''
      }
    }).compileComponents();

    component = TestBed.createComponent(
      HomeComponent
    ).componentInstance;
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente home', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Carga inicial
  it('deberia cargar publicaciones y favoritos', () => {
    expect(publicacionesMock.obtenerPublicaciones)
      .toHaveBeenCalledWith({
        limit: 30
      });

    expect(favoritosMock.cargarFavoritos)
      .toHaveBeenCalled();

    expect(component.loading()).toBe(false);
  });

  // PRUEBA 3: Mostrar publicaciones
  it('deberia mostrar las publicaciones iniciales', () => {
    expect(component.visiblePublications())
      .toEqual(publicaciones);
  });

  // PRUEBA 4: Tendencias
  it('deberia ordenar las tendencias por likes', () => {
    component.setTab('trending');

    expect(
      component.visiblePublications().map(p => p.id)
    ).toEqual(['2', '1']);

    expect(component.posts()[0].id).toBe('1');
  });

  // PRUEBA 5: Siguiendo
  it('deberia mostrar la pestana following vacia', () => {
    component.setTab('following');

    expect(component.visiblePublications())
      .toEqual([]);
  });

  // PRUEBA 6: Estado de carga
  it('deberia controlar el estado de carga', () => {
    const respuesta = new Subject();

    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(respuesta);

    component.loadFeed();

    expect(component.loading()).toBe(true);

    respuesta.next(publicaciones);
    respuesta.complete();

    expect(component.loading()).toBe(false);
  });

  // PRUEBA 7: Error del servicio
  it('deberia manejar errores al cargar publicaciones', () => {
    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(
        throwError(() => new Error('Error de conexion'))
      );

    component.loadFeed();

    expect(component.loading()).toBe(false);

    expect(component.errorMessage()).not.toBe('');
  });
});