
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { ExplorerComponent } from './explorer';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { PublicacionViewModel } from '../../core/models/publicacion.model';

describe('ExplorerComponent', () => {
  let component: ExplorerComponent;
  let fixture: ComponentFixture<ExplorerComponent>;
  let element: HTMLElement;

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

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      of(publicaciones)
    );

    await TestBed.configureTestingModule({
      imports: [ExplorerComponent],
      providers: [
        {
          provide: PublicacionesService,
          useValue: publicacionesMock
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ExplorerComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;

    fixture.detectChanges();
  });

  it('deberia crear el componente explorer', () => {
    expect(component).toBeTruthy();
    expect(element.querySelector('.explorer-page')).toBeTruthy();
  });

  it('deberia consultar publicaciones al iniciar', () => {
    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenCalledTimes(1);
    expect(component.posts().length).toBe(3);
    expect(component.loading()).toBe(false);
  });

  it('deberia mostrar el encabezado de Explorer', () => {
    expect(element.querySelector('h1')?.textContent)
      .toContain('Explora experiencias reales');

    expect(element.querySelector('.hero-badge')?.textContent)
      .toContain('DESCUBRIMIENTO KEFEX');
  });

  it('deberia mostrar el formulario de busqueda', () => {
    expect(element.querySelector('.search-field')).toBeTruthy();
    expect(element.querySelector('input[name="query"]')).toBeTruthy();
    expect(element.querySelector('button[type="submit"]')?.textContent)
      .toContain('Buscar');
  });

  it('deberia mostrar las categorias disponibles', () => {
    const botones = Array.from(
      element.querySelectorAll('.category-filters button')
    );

    expect(botones.length).toBe(component.categories.length);
    expect(botones[0].textContent?.trim()).toBe('Todas');
  });

  it('deberia iniciar con los filtros predeterminados', () => {
    expect(component.query()).toBe('');
    expect(component.category()).toBe('Todas');
    expect(component.sort()).toBe('recent');

    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenCalledWith({
      q: undefined,
      categoria: undefined,
      limit: 30
    });
  });

  it('deberia buscar publicaciones por texto', () => {
    component.query.set('Gaming');
    component.search();
    fixture.detectChanges();

    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenLastCalledWith({
      q: 'Gaming',
      categoria: undefined,
      limit: 30
    });
  });

  it('deberia eliminar espacios innecesarios de la busqueda', () => {
    component.query.set('   Diseno web   ');
    component.search();

    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenLastCalledWith({
      q: 'Diseno web',
      categoria: undefined,
      limit: 30
    });
  });

  it('deberia filtrar publicaciones por categoria', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      of([publicaciones[1]])
    );

    component.setCategory('Gaming');
    fixture.detectChanges();

    expect(component.category()).toBe('Gaming');

    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenLastCalledWith({
      q: undefined,
      categoria: 'Gaming',
      limit: 30
    });

    expect(component.posts().length).toBe(1);
    expect(component.posts()[0].categoria).toBe('Gaming');
  });

  it('deberia eliminar el filtro al seleccionar Todas', () => {
    component.setCategory('Gaming');
    component.setCategory('Todas');

    expect(component.category()).toBe('Todas');

    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenLastCalledWith({
      q: undefined,
      categoria: undefined,
      limit: 30
    });
  });

  it('deberia combinar busqueda y categoria', () => {
    component.query.set('Proyecto');
    component.setCategory('Gaming');

    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenLastCalledWith({
      q: 'Proyecto',
      categoria: 'Gaming',
      limit: 30
    });
  });

  it('deberia ordenar las publicaciones mas recientes primero', () => {
    component.setSort('recent');

    expect(component.sortedPosts().map(post => post.id))
      .toEqual(['3', '2', '1']);
  });

  it('deberia ordenar las publicaciones por cantidad de likes', () => {
    component.setSort('popular');

    expect(component.sortedPosts().map(post => post.id))
      .toEqual(['2', '1', '3']);
  });

  it('no deberia modificar el orden original de publicaciones', () => {
    component.setSort('popular');

    component.sortedPosts();

    expect(component.posts().map(post => post.id))
      .toEqual(['1', '2', '3']);
  });

  it('deberia mostrar las publicaciones cuando existen resultados', () => {
    fixture.detectChanges();

    expect(element.querySelector('.results-heading')).toBeTruthy();
    expect(element.querySelector('.results-heading span')?.textContent)
      .toContain('3 resultados');

    expect(element.querySelectorAll('app-publication-card').length).toBe(3);
  });

  it('deberia mostrar el estado de carga', () => {
    const respuesta = new Subject<PublicacionViewModel[]>();

    publicacionesMock.obtenerPublicaciones.mockReturnValue(respuesta);

    component.search();
    fixture.detectChanges();

    expect(component.loading()).toBe(true);
    expect(element.querySelector('[role="status"]')?.textContent)
      .toContain('Cargando contenido');

    respuesta.next(publicaciones);
    respuesta.complete();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
  });

  it('deberia mostrar un mensaje cuando no hay resultados', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(of([]));

    component.search();
    fixture.detectChanges();

    expect(component.posts()).toEqual([]);
    expect(element.textContent).toContain('No encontramos publicaciones');
    expect(element.textContent).toContain(
      'Prueba con otra búsqueda o categoría.'
    );
  });

  it('deberia limpiar los filtros desde el boton correspondiente', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(of([]));

    component.query.set('Sin resultados');
    component.setCategory('Gaming');
    fixture.detectChanges();

    const boton = element.querySelector(
      '.empty-state button'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();

    boton.click();
    fixture.detectChanges();

    expect(component.query()).toBe('');
    expect(component.category()).toBe('Todas');
    expect(publicacionesMock.obtenerPublicaciones).toHaveBeenLastCalledWith({
      q: undefined,
      categoria: undefined,
      limit: 30
    });
  });

  it('deberia mostrar un error si falla la consulta', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.search();
    fixture.detectChanges();

    expect(component.error())
      .toBe('No fue posible cargar las publicaciones.');

    expect(component.loading()).toBe(false);
    expect(element.querySelector('[role="alert"]')?.textContent)
      .toContain('No fue posible cargar las publicaciones.');
  });

  it('deberia permitir reintentar una consulta fallida', () => {
    publicacionesMock.obtenerPublicaciones
      .mockReturnValueOnce(
        throwError(() => new Error('Error de conexion'))
      )
      .mockReturnValueOnce(of(publicaciones));

    component.search();
    fixture.detectChanges();

    const boton = element.querySelector(
      '[role="alert"] button'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();

    boton.click();
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.posts().length).toBe(3);
    expect(component.loading()).toBe(false);
  });

  it('deberia limpiar el error al realizar una nueva busqueda', () => {
    component.error.set('Error anterior');
    component.search();
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.posts().length).toBe(3);
  });

  it('deberia cambiar el orden desde el selector del HTML', () => {
    const selector = element.querySelector(
      'select[name="sort"]'
    ) as HTMLSelectElement;

    expect(selector).toBeTruthy();

    selector.value = 'popular';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.sort()).toBe('popular');
    expect(component.sortedPosts().map(post => post.id))
      .toEqual(['2', '1', '3']);
  });

  it('deberia cambiar la categoria desde los botones del HTML', () => {
    const botones = Array.from(
      element.querySelectorAll('.category-filters button')
    ) as HTMLButtonElement[];

    const gaming = botones.find(
      boton => boton.textContent?.trim() === 'Gaming'
    );

    expect(gaming).toBeTruthy();

    gaming!.click();
    fixture.detectChanges();

    expect(component.category()).toBe('Gaming');
  });
});
