import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { ExplorerComponent } from './explorer';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { PublicacionViewModel } from '../../core/models/publicacion.model';

describe('ExplorerComponent', () => {
  let component: ExplorerComponent;
  let fixture: ComponentFixture<ExplorerComponent>;

  const publicacionesMock = {
    obtenerPublicaciones: vi.fn()
  };

  const publicaciones: PublicacionViewModel[] = [
    {
      id: '1',
      titulo: 'Diseno web',
      descripcion: 'Proyecto de diseno',
      imagenUrl: '',
      categoria: 'Diseño',
      autor: {
        id: '123',
        nombre: 'Andres',
        avatarUrl: '',
        username: 'andres'
      },
      likesCount: 10,
      fechaCreacion: '2026-11-01'
    },
    {
      id: '2',
      titulo: 'Proyecto Gaming',
      descripcion: 'Proyecto de videojuegos',
      imagenUrl: '',
      categoria: 'Gaming',
      autor: {
        id: '456',
        nombre: 'Ana',
        avatarUrl: '',
        username: 'ana'
      },
      likesCount: 50,
      fechaCreacion: '2026-11-02'
    },
    {
      id: '3',
      titulo: 'Proyecto Tecnologia',
      descripcion: 'Proyecto tecnologico',
      imagenUrl: '',
      categoria: 'Tecnología',
      autor: {
        id: '789',
        nombre: 'Daniel',
        avatarUrl: '',
        username: 'daniel'
      },
      likesCount: 5,
      fechaCreacion: '2026-11-03'
    }
  ];

  beforeEach(async () => {
    vi.resetAllMocks();

    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(of(publicaciones));

    await TestBed.configureTestingModule({
      imports: [ExplorerComponent],
      providers: [
        {
          provide: PublicacionesService,
          useValue: publicacionesMock
        }
      ]
    }).overrideComponent(ExplorerComponent, {
      set: {
        template: ''
      }
    }).compileComponents();

    fixture = TestBed.createComponent(ExplorerComponent);
    component = fixture.componentInstance;
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente explorer', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Carga inicial
  it('deberia consultar publicaciones al iniciar', () => {
    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenCalledTimes(1);

    expect(component.posts().length).toBe(3);
    expect(component.loading()).toBe(false);
  });

  // PRUEBA 3: Filtros iniciales
  it('deberia iniciar con todas las categorias', () => {
    expect(component.query()).toBe('');
    expect(component.category()).toBe('Todas');
    expect(component.sort()).toBe('recent');

    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenCalledWith({
      q: undefined,
      categoria: undefined,
      limit: 30
    });
  });

  // PRUEBA 4: Buscar por texto
  it('deberia buscar publicaciones por texto', () => {
    component.query.set('Gaming');

    component.search();

    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenLastCalledWith({
      q: 'Gaming',
      categoria: undefined,
      limit: 30
    });
  });

  // PRUEBA 5: Limpiar espacios
  it('deberia eliminar espacios innecesarios de la busqueda', () => {
    component.query.set('   Diseno web   ');

    component.search();

    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenLastCalledWith({
      q: 'Diseno web',
      categoria: undefined,
      limit: 30
    });
  });

  // PRUEBA 6: Filtrar categoria
  it('deberia filtrar publicaciones por categoria', () => {
    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(of([publicaciones[1]]));

    component.setCategory('Gaming');

    expect(component.category()).toBe('Gaming');

    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenLastCalledWith({
      q: undefined,
      categoria: 'Gaming',
      limit: 30
    });

    expect(component.posts().length).toBe(1);
    expect(component.posts()[0].categoria).toBe('Gaming');
  });

  // PRUEBA 7: Quitar filtro
  it('deberia eliminar el filtro al seleccionar Todas', () => {
    component.setCategory('Gaming');
    component.setCategory('Todas');

    expect(component.category()).toBe('Todas');

    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenLastCalledWith({
      q: undefined,
      categoria: undefined,
      limit: 30
    });
  });

  // PRUEBA 8: Filtros combinados
  it('deberia combinar busqueda y categoria', () => {
    component.query.set('Proyecto');

    component.setCategory('Gaming');

    expect(
      publicacionesMock.obtenerPublicaciones
    ).toHaveBeenLastCalledWith({
      q: 'Proyecto',
      categoria: 'Gaming',
      limit: 30
    });
  });

  // PRUEBA 9: Orden cronologico
  it('deberia ordenar las publicaciones mas recientes primero', () => {
    component.setSort('recent');

    expect(
      component.sortedPosts().map(post => post.id)
    ).toEqual(['3', '2', '1']);
  });

  // PRUEBA 10: Orden por popularidad
  it('deberia ordenar las publicaciones por cantidad de likes', () => {
    component.setSort('popular');

    expect(
      component.sortedPosts().map(post => post.id)
    ).toEqual(['2', '1', '3']);
  });

  // PRUEBA 11: Ordenar sin modificar el arreglo original
  it('no deberia modificar el orden original de publicaciones', () => {
    component.setSort('popular');

    component.sortedPosts();

    expect(
      component.posts().map(post => post.id)
    ).toEqual(['1', '2', '3']);
  });

  // PRUEBA 12: Estado de carga
  it('deberia controlar el estado de carga de una busqueda', () => {
    const respuesta = new Subject<PublicacionViewModel[]>();

    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(respuesta);

    component.search();

    expect(component.loading()).toBe(true);

    respuesta.next(publicaciones);
    respuesta.complete();

    expect(component.loading()).toBe(false);
    expect(component.posts().length).toBe(3);
  });

  // PRUEBA 13: Sin resultados
  it('deberia aceptar una busqueda sin resultados', () => {
    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(of([]));

    component.search();

    expect(component.posts()).toEqual([]);
    expect(component.sortedPosts()).toEqual([]);
    expect(component.loading()).toBe(false);
  });

  // PRUEBA 14: Error del servicio
  it('deberia mostrar un error si falla la consulta', () => {
    publicacionesMock.obtenerPublicaciones
      .mockReturnValue(
        throwError(() => new Error('Error de conexion'))
      );

    component.search();

    expect(component.error())
      .toBe('No fue posible cargar las publicaciones.');

    expect(component.loading()).toBe(false);
  });

  // PRUEBA 15: Recuperacion de un error
  it('deberia limpiar el error al realizar una nueva busqueda', () => {
    component.error.set('Error anterior');

    component.search();

    expect(component.error()).toBe('');
    expect(component.posts().length).toBe(3);
  });
});