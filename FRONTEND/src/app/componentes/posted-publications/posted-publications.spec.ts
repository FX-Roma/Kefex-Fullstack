import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { PostedPublications } from './posted-publications';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { PublicacionViewModel } from '../../core/models/publicacion.model';

describe('PostedPublications', () => {
  let component: PostedPublications;
  let router: Router;

  const publicacion: PublicacionViewModel = {
    id: '1',
    titulo: 'Producto ecologico',
    descripcion: 'Publicacion de prueba',
    imagenUrl: '',
    categoria: 'ecologicos',
    autor: {
      id: '1',
      nombre: 'Andres',
      avatarUrl: '',
      username: 'andres'
    },
    likesCount: 5,
    fechaCreacion: '2026-12-01'
  };

  const publicaciones = [
    publicacion,
    {
      ...publicacion,
      id: '2',
      categoria: 'sombrillas'
    },
    {
      ...publicacion,
      id: '3',
      categoria: ' ECOLOGICOS '
    },
    {
      ...publicacion,
      id: '4',
      categoria: 'General'
    }
  ];

  const publicacionesMock = {
    obtenerPublicaciones: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    localStorage.clear();

    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(of(publicaciones));

    await TestBed.configureTestingModule({
      imports: [PostedPublications],
      providers: [
        provideRouter([]),
        {
          provide: PublicacionesService,
          useValue: publicacionesMock
        }
      ]
    }).overrideComponent(PostedPublications, {
      set: { template: '' }
    }).compileComponents();

    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component = TestBed.createComponent(
      PostedPublications
    ).componentInstance;

    component.ngOnInit();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Carga inicial
  it('deberia consultar las publicaciones al iniciar', () => {
    expect(publicacionesMock.obtenerPublicaciones)
      .toHaveBeenCalledWith({ limit: 50 });
  });

  // PRUEBA 3: Filtrar ecologicos
  it('deberia filtrar las publicaciones ecologicas', () => {
    expect(component.publicacionesEcologicos().length)
      .toBe(2);
  });

  // PRUEBA 4: Filtrar sombrillas
  it('deberia filtrar las publicaciones de sombrillas', () => {
    expect(component.publicacionesSombrillas().length)
      .toBe(1);

    expect(component.publicacionesSombrillas()[0].id)
      .toBe('2');
  });

  // PRUEBA 5: Estado de carga
  it('deberia controlar el estado de carga', () => {
    const respuesta = new Subject<PublicacionViewModel[]>();

    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(respuesta);

    component.cargarSecciones();

    expect(component.isLoading()).toBe(true);

    respuesta.next(publicaciones);
    respuesta.complete();

    expect(component.isLoading()).toBe(false);
  });

  // PRUEBA 6: Error del servidor
  it('deberia manejar errores al cargar publicaciones', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.cargarSecciones();

    expect(component.errorMessage())
      .toContain('No fue posible cargar');

    expect(component.isLoading()).toBe(false);
  });

  // PRUEBA 7: Abrir publicacion
  it('deberia navegar a la publicacion seleccionada', () => {
    component.abrirPublicacion(publicacion);

    expect(router.navigate)
      .toHaveBeenCalledWith(['/publicaciones', '1']);
  });

  // PRUEBA 8: Publicacion sin ID
  it('no deberia navegar si falta el identificador', () => {
    component.abrirPublicacion({
      ...publicacion,
      id: ''
    });

    expect(router.navigate).not.toHaveBeenCalled();
  });

  // PRUEBA 9: Identificador
  it('deberia retornar el identificador como texto', () => {
    expect(component.trackById(0, {
      ...publicacion,
      id: 123
    })).toBe('123');
  });

  // PRUEBA 10: Cerrar sesion
  it('deberia eliminar el token y navegar al login', () => {
    localStorage.setItem('token', 'token-prueba');

    component.logout();

    expect(localStorage.getItem('token')).toBeNull();

    expect(router.navigate)
      .toHaveBeenCalledWith(['/login']);
  });
});