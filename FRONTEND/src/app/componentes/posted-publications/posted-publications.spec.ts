
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { PostedPublications } from './posted-publications';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { PublicacionViewModel } from '../../core/models/publicacion.model';

describe('PostedPublications', () => {
  let fixture: ComponentFixture<PostedPublications>;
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

  const publicaciones: PublicacionViewModel[] = [
    publicacion,
    {
      ...publicacion,
      id: '2',
      titulo: 'Sombrilla de prueba',
      categoria: 'sombrillas',
      imagenUrl: 'https://example.com/sombrilla.jpg'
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

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      of(publicaciones)
    );

    await TestBed.configureTestingModule({
      imports: [PostedPublications],
      providers: [
        provideRouter([]),
        {
          provide: PublicacionesService,
          useValue: publicacionesMock
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(PostedPublications);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  // 1. Creacion
  it('deberia crear el componente', () => {
    expect(component).toBeTruthy();
  });

  // 2. Carga inicial
  it('deberia consultar las publicaciones al iniciar', () => {
    expect(publicacionesMock.obtenerPublicaciones)
      .toHaveBeenCalledWith({ limit: 50 });
  });

  // 3. Filtrar ecologicos
  it('deberia filtrar las publicaciones ecologicas', () => {
    expect(component.publicacionesEcologicos().length).toBe(2);
  });

  // 4. Filtrar sombrillas
  it('deberia filtrar las publicaciones de sombrillas', () => {
    expect(component.publicacionesSombrillas().length).toBe(1);

    expect(component.publicacionesSombrillas()[0].id).toBe('2');
  });

  // 5. Estado de carga
  it('deberia controlar el estado de carga', () => {
    const respuesta = new Subject<PublicacionViewModel[]>();

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      respuesta
    );

    component.cargarSecciones();
    fixture.detectChanges();

    expect(component.isLoading()).toBe(true);

    expect(
      fixture.nativeElement.querySelector('[role="status"]')
    ).toBeTruthy();

    respuesta.next(publicaciones);
    respuesta.complete();

    fixture.detectChanges();

    expect(component.isLoading()).toBe(false);
  });

  // 6. Error del servidor
  it('deberia manejar errores al cargar publicaciones', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.cargarSecciones();
    fixture.detectChanges();

    expect(component.errorMessage())
      .toContain('No fue posible cargar');

    expect(component.isLoading()).toBe(false);

    expect(
      fixture.nativeElement.querySelector('[role="alert"]')
    ).toBeTruthy();

    consoleSpy.mockRestore();
  });

  // 7. Abrir publicacion
  it('deberia navegar a la publicacion seleccionada', () => {
    component.abrirPublicacion(publicacion);

    expect(router.navigate)
      .toHaveBeenCalledWith(['/publicaciones', '1']);
  });

  // 8. Publicacion sin ID
  it('no deberia navegar si falta el identificador', () => {
    component.abrirPublicacion({
      ...publicacion,
      id: ''
    });

    expect(router.navigate).not.toHaveBeenCalled();
  });

  // 9. Identificador
  it('deberia retornar el identificador como texto', () => {
    expect(component.trackById(0, {
      ...publicacion,
      id: 123
    } as any)).toBe('123');
  });

  // 10. Cerrar sesion
  it('deberia eliminar el token y navegar al login', () => {
    localStorage.setItem('token', 'token-prueba');

    component.logout();

    expect(localStorage.getItem('token')).toBeNull();

    expect(router.navigate)
      .toHaveBeenCalledWith(['/login']);
  });

  // 11. Mostrar encabezado
  it('deberia mostrar el encabezado de publicaciones', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.publications-page')).toBeTruthy();
    expect(html.querySelector('#publications-title')?.textContent)
      .toContain('Mis publicaciones');
  });

  // 12. Mostrar descripcion
  it('deberia mostrar la descripcion de la pagina', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent)
      .toContain('Consulta las publicaciones de la comunidad');
  });

  // 13. Mostrar boton actualizar
  it('deberia mostrar el boton actualizar', () => {
    const html = fixture.nativeElement as HTMLElement;
    const boton = html.querySelector('.refresh-button');

    expect(boton).toBeTruthy();
    expect(boton?.textContent).toContain('Actualizar');
  });

  // 14. Actualizar publicaciones
  it('deberia cargar nuevamente al pulsar actualizar', () => {
    const boton = fixture.nativeElement.querySelector(
      '.page-header .refresh-button'
    ) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(publicacionesMock.obtenerPublicaciones)
      .toHaveBeenCalledTimes(2);
  });

  // 15. Mostrar seccion ecologicos
  it('deberia mostrar la seccion de productos ecologicos', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('#eco-title')?.textContent)
      .toContain('Ecológicos');
  });

  // 16. Mostrar seccion sombrillas
  it('deberia mostrar la seccion de sombrillas', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('#umbrella-title')?.textContent)
      .toContain('Sombrillas');
  });

  // 17. Mostrar cantidad de publicaciones
  it('deberia mostrar las cantidades por categoria', () => {
    const html = fixture.nativeElement as HTMLElement;
    const cantidades = html.querySelectorAll('.count-pill');

    expect(cantidades.length).toBe(2);
    expect(cantidades[0].textContent).toContain('2 publicaciones');
    expect(cantidades[1].textContent).toContain('1 publicaciones');
  });

  // 18. Mostrar publicaciones ecologicas
  it('deberia mostrar las tarjetas de publicaciones ecologicas', () => {
    const html = fixture.nativeElement as HTMLElement;

    const seccion = html.querySelector('#eco-title')?.closest('section');

    expect(seccion?.querySelectorAll('.publication-card').length)
      .toBe(2);
  });

  // 19. Mostrar publicaciones de sombrillas
  it('deberia mostrar las tarjetas de sombrillas', () => {
    const html = fixture.nativeElement as HTMLElement;

    const seccion = html.querySelector('#umbrella-title')?.closest('section');

    expect(seccion?.querySelectorAll('.publication-card').length)
      .toBe(1);
  });

  // 20. Mostrar imagen de publicacion
  it('deberia mostrar la imagen cuando la publicacion tiene imagenUrl', () => {
    const html = fixture.nativeElement as HTMLElement;

    const imagen = html.querySelector(
      '#umbrella-title'
    )?.closest('section')?.querySelector('.publication-image');

    expect(imagen).toBeTruthy();
    expect(imagen?.getAttribute('src'))
      .toBe('https://example.com/sombrilla.jpg');
  });

  // 21. Mostrar marcador cuando no hay imagen
  it('deberia mostrar el marcador KEFEX cuando no hay imagen', () => {
    const html = fixture.nativeElement as HTMLElement;

    const marcador = html.querySelector(
      '#eco-title'
    )?.closest('section')?.querySelector('.image-placeholder');

    expect(marcador).toBeTruthy();
    expect(marcador?.textContent).toContain('KEFEX');
  });

  // 22. Mostrar informacion de la publicacion
  it('deberia mostrar titulo y descripcion de las publicaciones', () => {
    const html = fixture.nativeElement as HTMLElement;

    const seccion = html.querySelector('#eco-title')?.closest('section');

    expect(seccion?.textContent).toContain('Producto ecologico');
    expect(seccion?.textContent).toContain('Publicacion de prueba');
  });

  // 23. Mostrar autor y valoraciones
  it('deberia mostrar autor y cantidad de likes', () => {
    const html = fixture.nativeElement as HTMLElement;

    const seccion = html.querySelector('#eco-title')?.closest('section');

    expect(seccion?.textContent).toContain('Andres');
    expect(seccion?.textContent).toContain('5');
  });

  // 24. Mostrar categoria y fecha
  it('deberia mostrar categoria y fecha de publicacion', () => {
    const html = fixture.nativeElement as HTMLElement;

    const seccion = html.querySelector('#eco-title')?.closest('section');

    expect(seccion?.querySelector('.category-tag')?.textContent)
      .toContain('ecologicos');

    expect(seccion?.querySelector('time')).toBeTruthy();
  });

  // 25. Boton ver publicacion
  it('deberia mostrar los botones para ver publicaciones', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelectorAll('.text-action').length).toBe(3);
  });

  // 26. Navegar desde el boton ver publicacion
  it('deberia navegar al pulsar ver publicacion', () => {
    const boton = fixture.nativeElement.querySelector(
      '.text-action'
    ) as HTMLButtonElement;

    boton.click();

    expect(router.navigate)
      .toHaveBeenCalledWith(['/publicaciones', '1']);
  });

  // 27. Mostrar estado vacio de ecologicos
  it('deberia mostrar mensaje cuando no hay publicaciones ecologicas', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      of(publicaciones.filter(p => p.categoria === 'sombrillas'))
    );

    component.cargarSecciones();
    fixture.detectChanges();

    const seccion = fixture.nativeElement.querySelector(
      '#eco-title'
    )?.closest('section');

    expect(seccion?.querySelector('.empty-state')).toBeTruthy();
    expect(seccion?.textContent)
      .toContain('Todavía no hay publicaciones en esta categoría.');
  });

  // 28. Mostrar estado vacio de sombrillas
  it('deberia mostrar mensaje cuando no hay publicaciones de sombrillas', () => {
    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      of(publicaciones.filter(p => p.categoria === 'ecologicos'))
    );

    component.cargarSecciones();
    fixture.detectChanges();

    const seccion = fixture.nativeElement.querySelector(
      '#umbrella-title'
    )?.closest('section');

    expect(seccion?.querySelector('.empty-state')).toBeTruthy();
  });

  // 29. Mostrar error y reintentar
  it('deberia mostrar el boton reintentar cuando ocurre un error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.cargarSecciones();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent)
      .toContain('No se pudieron cargar las publicaciones');

    expect(html.textContent).toContain('Reintentar');
  });

  // 30. Reintentar desde el boton
  it('deberia volver a consultar al pulsar reintentar', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.cargarSecciones();
    fixture.detectChanges();

    publicacionesMock.obtenerPublicaciones.mockReturnValue(
      of(publicaciones)
    );

    const boton = fixture.nativeElement.querySelector(
      '[role="alert"] button'
    ) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(publicacionesMock.obtenerPublicaciones)
      .toHaveBeenCalledTimes(3);

    expect(component.errorMessage()).toBe('');
    expect(component.isLoading()).toBe(false);
  });
});
