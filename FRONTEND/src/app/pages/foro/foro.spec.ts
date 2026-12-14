
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { ForoComponent } from './foro';
import { ForoService } from '../../core/services/foro.service';

describe('ForoComponent', () => {
  let component: ForoComponent;
  let fixture: ComponentFixture<ForoComponent>;

  const hilo: any = {
    id: '1',
    titulo: 'Hola',
    contenido: 'Prueba',
    categoria: 'General',
    autorNombre: 'Ana',
    autorAvatar: '',
    votosCount: 0,
    comentariosCount: 0,
    fechaCreacion: '',
    score: 5
  };

  const comentario: any = {
    id: 'c1',
    autorNombre: 'Ana',
    autorAvatar: '',
    contenido: 'Hola',
    fecha: ''
  };

  const foroMock = {
    obtenerHilos: vi.fn(),
    obtenerComentarios: vi.fn(),
    agregarComentario: vi.fn(),
    crearHilo: vi.fn()
  };

  const authMock = {
    isAuthenticated: vi.fn(),
    currentUser: signal<any>({ name: 'Ana' })
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    authMock.isAuthenticated.mockReturnValue(true);
    authMock.currentUser.set({ name: 'Ana' });

    foroMock.obtenerHilos.mockReturnValue(of([hilo]));
    foroMock.obtenerComentarios.mockReturnValue(of([comentario]));
    foroMock.agregarComentario.mockReturnValue(of(comentario));
    foroMock.crearHilo.mockReturnValue(of(hilo));

    await TestBed.configureTestingModule({
      imports: [ForoComponent],
      providers: [
        provideRouter([]),
        { provide: ForoService, useValue: foroMock },
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ForoComponent);
    component = fixture.componentInstance;

    // Ejecuta ngOnInit y carga la plantilla real.
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // 1. Crear componente
  it('deberia crear el componente foro', () => {
    expect(component).toBeTruthy();
  });

  // 2. Cargar hilos
  it('deberia cargar los hilos del foro', () => {
    expect(component.hilos()).toEqual([hilo]);
    expect(component.loading()).toBe(false);
    expect(foroMock.obtenerHilos).toHaveBeenCalled();
  });

  // 3. Mostrar los hilos en la plantilla
  it('deberia mostrar las discusiones en pantalla', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.hilo-card')).toBeTruthy();
    expect(html.textContent).toContain('Hola');
    expect(html.textContent).toContain('Prueba');
    expect(html.textContent).toContain('Ana');
  });

  // 4. Mostrar estado de carga
  it('deberia mostrar el mensaje mientras carga', () => {
    component.loading.set(true);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Cargando conversaciones');
  });

  // 5. Usuario sin sesión al comentar
  it('deberia bloquear comentarios sin autenticacion', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    component.submitComment(hilo);

    expect(foroMock.agregarComentario).not.toHaveBeenCalled();
    expect(component.errorMessage()).toContain('Inicia sesión');
  });

  // 6. Abrir comentarios
  it('deberia cargar los comentarios de un hilo', () => {
    component.toggleComments(hilo);
    fixture.detectChanges();

    expect(component.activeThread()).toBe('1');
    expect(component.commentsByThread()['1']).toEqual([comentario]);
    expect(foroMock.obtenerComentarios).toHaveBeenCalledWith('1');

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('.comments-panel')).toBeTruthy();
    expect(html.textContent).toContain('Comentarios');
  });

  // 7. Cerrar comentarios
  it('deberia cerrar los comentarios al pulsar nuevamente', () => {
    component.toggleComments(hilo);
    component.toggleComments(hilo);
    fixture.detectChanges();

    expect(component.activeThread()).toBeNull();
    expect(fixture.nativeElement.querySelector('.comments-panel')).toBeNull();
  });

  // 8. No volver a cargar comentarios existentes
  it('no deberia solicitar nuevamente comentarios ya cargados', () => {
    component.toggleComments(hilo);
    component.toggleComments(hilo);
    component.toggleComments(hilo);

    expect(foroMock.obtenerComentarios).toHaveBeenCalledTimes(1);
  });

  // 9. Error al cargar comentarios
  it('deberia manejar errores al cargar comentarios', () => {
    foroMock.obtenerComentarios.mockReturnValue(
      throwError(() => new Error('Error'))
    );

    component.toggleComments(hilo);

    expect(component.errorMessage()).toContain(
      'No fue posible cargar los comentarios'
    );
  });

  // 10. Publicar comentario
  it('deberia publicar un comentario correctamente', () => {
    component.commentDraft = ' Hola ';

    component.submitComment(hilo);

    expect(foroMock.agregarComentario).toHaveBeenCalledWith('1', 'Hola');
    expect(component.hilos()[0].comentariosCount).toBe(1);
    expect(component.commentDraft).toBe('');
  });

  // 11. No publicar comentario vacío
  it('no deberia publicar un comentario vacio', () => {
    component.commentDraft = '   ';

    component.submitComment(hilo);

    expect(foroMock.agregarComentario).not.toHaveBeenCalled();
  });

  // 12. Error al publicar comentario
  it('deberia manejar errores al publicar comentarios', () => {
    foroMock.agregarComentario.mockReturnValue(
      throwError(() => new Error('Error'))
    );

    component.commentDraft = 'Comentario de prueba';
    component.submitComment(hilo);

    expect(component.errorMessage()).toContain(
      'No fue posible publicar el comentario'
    );
  });

  // 13. Crear hilo sin título o contenido
  it('no deberia crear un hilo sin contenido', () => {
    component.nuevoTitulo = '';
    component.nuevoContenido = '';

    component.crearNuevoHilo();

    expect(foroMock.crearHilo).not.toHaveBeenCalled();
    expect(component.errorMessage()).toContain(
      'Completa el título y el contenido'
    );
  });

  // 14. Crear hilo correctamente
  it('deberia crear un nuevo hilo', () => {
    component.abrirModal();

    component.nuevoTitulo = 'Hola';
    component.nuevoContenido = 'Prueba';

    component.crearNuevoHilo();
    fixture.detectChanges();

    expect(foroMock.crearHilo).toHaveBeenCalledWith({
      titulo: 'Hola',
      contenido: 'Prueba',
      categoria: 'General',
      authorName: 'Ana',
      score: 5
    });

    expect(component.hilos().length).toBe(2);
    expect(component.modalCrearAbierto()).toBe(false);
    expect(component.nuevoTitulo).toBe('');
    expect(component.nuevoContenido).toBe('');
    expect(component.errorMessage()).toBe('');
  });

  // 15. Crear hilo con nombre alternativo
  it('deberia utilizar el nombre alternativo del usuario', () => {
    authMock.currentUser.set({ nombre: 'Carlos' });

    component.nuevoTitulo = 'Nuevo tema';
    component.nuevoContenido = 'Contenido';

    component.crearNuevoHilo();

    expect(foroMock.crearHilo).toHaveBeenCalledWith(
      expect.objectContaining({
        authorName: 'Carlos'
      })
    );
  });

  // 16. Crear hilo con nombre predeterminado
  it('deberia utilizar Miembro KEFEX si no hay nombre de usuario', () => {
    authMock.currentUser.set(null);

    component.nuevoTitulo = 'Nuevo tema';
    component.nuevoContenido = 'Contenido';

    component.crearNuevoHilo();

    expect(foroMock.crearHilo).toHaveBeenCalledWith(
      expect.objectContaining({
        authorName: 'Miembro KEFEX'
      })
    );
  });

  // 17. Error al crear hilo
  it('deberia manejar errores al crear un hilo', () => {
    foroMock.crearHilo.mockReturnValue(
      throwError(() => new Error('Error'))
    );

    component.nuevoTitulo = 'Nuevo tema';
    component.nuevoContenido = 'Contenido';

    component.crearNuevoHilo();

    expect(component.errorMessage()).toContain(
      'No fue posible publicar el hilo'
    );
  });

  // 18. Abrir modal
  it('deberia abrir el modal para crear un hilo', () => {
    component.abrirModal();
    fixture.detectChanges();

    expect(component.modalCrearAbierto()).toBe(true);

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[role="dialog"]')).toBeTruthy();
  });

  // 19. Bloquear modal sin autenticación
  it('no deberia abrir el modal sin iniciar sesion', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    component.abrirModal();

    expect(component.modalCrearAbierto()).toBe(false);
    expect(component.errorMessage()).toContain('Inicia sesión');
  });

  // 20. Cerrar modal y limpiar campos
  it('deberia cerrar el modal y limpiar los campos', () => {
    component.abrirModal();
    component.nuevoTitulo = 'Prueba';
    component.nuevoContenido = 'Contenido';

    component.cerrarModal();

    expect(component.modalCrearAbierto()).toBe(false);
    expect(component.nuevoTitulo).toBe('');
    expect(component.nuevoContenido).toBe('');
  });

  // 21. Error al cargar hilos
  it('deberia manejar errores al cargar hilos', () => {
    foroMock.obtenerHilos.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.cargarHilos();

    expect(component.errorMessage()).toContain(
      'No fue posible conectar con las discusiones'
    );
    expect(component.loading()).toBe(false);
  });

  // 22. Convertir ID a texto
  it('deberia convertir el identificador del hilo a string', () => {
    expect(component.threadKey(123)).toBe('123');
    expect(component.threadKey('abc')).toBe('abc');
  });

  // 23. Mostrar alerta de error
  it('deberia mostrar el mensaje de error en la plantilla', () => {
    component.errorMessage.set('Error de prueba');
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.forum-alert')).toBeTruthy();
    expect(html.textContent).toContain('Error de prueba');
  });

  // 24. Mostrar mensaje cuando no hay hilos
  it('deberia mostrar el estado vacio cuando no hay discusiones', () => {
    component.hilos.set([]);
    component.loading.set(false);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Abre la primera conversación');
    expect(html.textContent).toContain('La comunidad empieza con una buena pregunta.');
  });

  // 25. Filtrar por categoría
  it('deberia filtrar los hilos por categoria', () => {
    component.hilos.set([
      hilo,
      { ...hilo, id: '2', titulo: 'Tecnología', categoria: 'technology' }
    ]);

    component.categoriaFiltro.set('technology');
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Tecnología');
    expect(html.textContent).not.toContain('Hola');
  });

  // 26. Mostrar formulario de comentarios sin autenticación
  it('deberia mostrar el enlace de inicio de sesion en comentarios', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    component.toggleComments(hilo);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('a[routerLink="/login"]')).toBeTruthy();
    expect(html.textContent).toContain('para comentar');
  });

  // 27. Mostrar mensaje cuando no hay comentarios
  it('deberia mostrar mensaje cuando un hilo no tiene comentarios', () => {
    foroMock.obtenerComentarios.mockReturnValue(of([]));

    component.toggleComments(hilo);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain(
      'Todavía no hay comentarios'
    );
  });

  // 28. Cancelar modal desde la plantilla
  it('deberia cerrar el modal al pulsar cancelar', () => {
    component.abrirModal();
    fixture.detectChanges();

    const botones = Array.from(
      fixture.nativeElement.querySelectorAll('button')
    ) as HTMLButtonElement[];

    const cancelar = botones.find(
      boton => boton.textContent?.trim() === 'Cancelar'
    );

    expect(cancelar).toBeTruthy();

    cancelar!.click();
    fixture.detectChanges();

    expect(component.modalCrearAbierto()).toBe(false);
  });

  // 29. Filtrar por E-commerce desde la plantilla
  it('deberia activar el filtro E-commerce al pulsar su boton', () => {
    component.hilos.set([
      hilo,
      { ...hilo, id: '2', titulo: 'Compra online', categoria: 'ecommerce' }
    ]);
    fixture.detectChanges();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.forum-sidebar button')
    ).find((item: any) => item.textContent.includes('E-commerce')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.categoriaFiltro()).toBe('ecommerce');
    expect(fixture.nativeElement.textContent).toContain('Compra online');
    expect(fixture.nativeElement.textContent).not.toContain('Hola');
    expect(boton.classList).toContain('active');
  });

  // 30. Filtrar por Tecnología desde la plantilla
  it('deberia activar el filtro Tecnologia al pulsar su boton', () => {
    component.hilos.set([
      hilo,
      { ...hilo, id: '2', titulo: 'Tecnología', categoria: 'technology' }
    ]);
    fixture.detectChanges();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.forum-sidebar button')
    ).find((item: any) => item.textContent.includes('Tecnología')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.categoriaFiltro()).toBe('technology');
    expect(fixture.nativeElement.textContent).toContain('Tecnología');
    expect(fixture.nativeElement.textContent).not.toContain('Hola');
  });

  // 31. Filtrar por Gaming desde la plantilla
  it('deberia activar el filtro Gaming al pulsar su boton', () => {
    component.hilos.set([
      hilo,
      { ...hilo, id: '2', titulo: 'Partida', categoria: 'gaming' }
    ]);
    fixture.detectChanges();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.forum-sidebar button')
    ).find((item: any) => item.textContent.includes('Gaming')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.categoriaFiltro()).toBe('gaming');
    expect(fixture.nativeElement.textContent).toContain('Partida');
    expect(fixture.nativeElement.textContent).not.toContain('Hola');
  });

  // 32. Restaurar todas las categorías
  it('deberia mostrar todas las conversaciones al pulsar Todas', () => {
    component.hilos.set([
      hilo,
      { ...hilo, id: '2', titulo: 'Tecnología', categoria: 'technology' }
    ]);
    component.categoriaFiltro.set('technology');
    fixture.detectChanges();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.forum-sidebar button')
    ).find((item: any) => item.textContent.includes('Todas las conversaciones')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.categoriaFiltro()).toBe('todos');
    expect(fixture.nativeElement.textContent).toContain('Hola');
    expect(fixture.nativeElement.textContent).toContain('Tecnología');
  });

  // 33. Actualizar hilos desde la alerta
  it('deberia volver a cargar los hilos al pulsar Actualizar', () => {
    component.errorMessage.set('Error temporal');
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('.forum-alert button') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();

    expect(foroMock.obtenerHilos).toHaveBeenCalledTimes(2);
    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('.forum-alert')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.forum-alert')?.textContent).toContain('Error temporal');
  });

  // 34. Bloquear la creación de hilos sin autenticación desde el modal
  it('deberia mostrar el aviso al intentar crear un hilo sin sesion', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    const boton = fixture.nativeElement.querySelector('.page-heading button') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();

    expect(component.modalCrearAbierto()).toBe(false);
    expect(component.errorMessage()).toContain('Inicia sesión para crear un hilo');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  // 35. Cerrar el modal al pulsar fuera de su contenido
  it('deberia cerrar el modal al pulsar el fondo', () => {
    component.abrirModal();
    fixture.detectChanges();

    const backdrop = fixture.nativeElement.querySelector('.modal-backdrop') as HTMLElement;
    backdrop.click();
    fixture.detectChanges();

    expect(component.modalCrearAbierto()).toBe(false);
  });

  // 36. Mantener abierto el modal al pulsar dentro de su contenido
  it('no deberia cerrar el modal al pulsar dentro del contenido', () => {
    component.abrirModal();
    fixture.detectChanges();

    const modal = fixture.nativeElement.querySelector('.modal-content') as HTMLElement;
    modal.click();
    fixture.detectChanges();

    expect(component.modalCrearAbierto()).toBe(true);
  });

  // 37. Mostrar formulario de comentario habilitado para usuario autenticado
  it('deberia habilitar el formulario de comentarios con sesion', () => {
    component.toggleComments(hilo);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('.comment-form input') as HTMLInputElement;
    const boton = fixture.nativeElement.querySelector('.comment-form button') as HTMLButtonElement;

    expect(input.disabled).toBe(false);
    expect(boton.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.comment-item')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Hola');
  });

  // 38. Mostrar acceso al inicio de sesión para comentar sin autenticación
  it('deberia mostrar el acceso de inicio de sesion al comentar sin sesion', () => {
    authMock.isAuthenticated.mockReturnValue(false);
    component.toggleComments(hilo);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('.comment-form input') as HTMLInputElement;
    const boton = fixture.nativeElement.querySelector('.comment-form button') as HTMLButtonElement;

    expect(input.disabled).toBe(false);
    expect(boton.disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('a[routerLink="/login"]')).toBeTruthy();
  });

  // 39. Mostrar datos y campos del modal
  it('deberia mostrar los campos y opciones del formulario de nuevo hilo', () => {
    component.abrirModal();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#thread-title')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#thread-content')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#thread-category option[value="Gaming"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('#thread-rating option').length).toBeGreaterThan(1);
        expect(fixture.nativeElement.querySelector('[aria-labelledby="create-thread-title"]')).toBeTruthy();
  });

});
