import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AdminComponent } from './admin';
import { AuthService } from '../../core/services/auth.service';
import { ProductosService } from '../../core/services/productos-service';
import { environment } from '../../enviroments/enviroment';

describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let httpMock: HttpTestingController;

  const API = environment.apiUrl;

  const usuarios = [
    {
      _id: '1',
      name: 'Andres',
      email: 'admin@correo.com',
      rol: 'admin' as const,
      estado: 'activo'
    },
    {
      _id: '2',
      name: 'Ana',
      email: 'ana@correo.com',
      rol: 'user' as const,
      estado: 'inactivo'
    }
  ];

  const publicaciones = [
    {
      _id: 'p1',
      contenido: 'Publicacion de prueba',
      categoria: 'diseno',
      autor: { name: 'Andres' }
    }
  ];

  const comentarios = [
    {
      _id: 'c1',
      texto: 'Comentario de prueba',
      autor: { nombre: 'Ana' }
    }
  ];

  let authMock: {
    currentUser: ReturnType<typeof signal<any>>;
  };

  const productosMock = {
    obtenerTodos: vi.fn().mockReturnValue(of([])),
    crear: vi.fn().mockReturnValue(of({})),
    actualizar: vi.fn().mockReturnValue(of({})),
    eliminar: vi.fn().mockReturnValue(of({}))
  };

  function responderCargaInicial(
    users: any[] = usuarios,
    posts: any[] = publicaciones,
    comments: any[] = comentarios,
    health: any = { status: 'ok' }
  ) {
    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush({ users });

    httpMock.expectOne(`${API}/publicaciones`)
      .flush({ publicaciones: posts });

    httpMock.expectOne(`${API}/comments`)
      .flush({ data: comments });

    httpMock.expectOne(`${API}/health`).flush(health);

    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.clearAllMocks();

    // Cada prueba recibe una sesion nueva para evitar que una prueba
    // altere el usuario actual de las pruebas siguientes.
    authMock = {
      currentUser: signal({ id: '1', rol: 'admin' })
    };

    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authMock },
        { provide: ProductosService, useValue: productosMock }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('deberia crear el panel administrativo y mostrar el resumen inicial', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.admin-page')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Panel de');
    expect(fixture.nativeElement.textContent).toContain('Consola protegida');

    responderCargaInicial();

    expect(fixture.nativeElement.textContent).toContain('Usuarios registrados');
    expect(fixture.nativeElement.textContent).toContain('Administradores');
    expect(fixture.nativeElement.textContent).toContain('Publicaciones');
    expect(fixture.nativeElement.textContent).toContain('Operativa');
  });

  it('deberia controlar y mostrar el estado de carga inicial', () => {
    expect(component.loading()).toBe(true);
    expect(component.moderationLoading()).toBe(true);

    component.selectTab('users');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cargando usuarios');

    component.selectTab('moderation');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cargando publicaciones');
    expect(fixture.nativeElement.textContent).toContain('Cargando comentarios');

    responderCargaInicial();

    expect(component.loading()).toBe(false);
    expect(component.moderationLoading()).toBe(false);
  });

  it('deberia cargar usuarios, administradores y usuarios activos', () => {
    responderCargaInicial();

    expect(component.users()).toEqual(usuarios);
    expect(component.admins).toBe(1);
    expect(component.activeUsers).toBe(1);
  });

  it('deberia cargar publicaciones y comentarios para moderacion', () => {
    responderCargaInicial();

    expect(component.publications()).toEqual(publicaciones);
    expect(component.comments()).toEqual(comentarios);

    component.selectTab('moderation');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Publicacion de prueba');
    expect(fixture.nativeElement.textContent).toContain('Comentario de prueba');
    expect(fixture.nativeElement.textContent).toContain('Andres');
    expect(fixture.nativeElement.textContent).toContain('Ana');
  });

  it('deberia mostrar el estado de la API como operativa', () => {
    responderCargaInicial();

    expect(component.serverStatus()).toBe('online');
    expect(fixture.nativeElement.textContent).toContain('Operativa');
  });

  it('deberia mostrar la API sin conexion cuando falla la verificacion', () => {
    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush({ users: usuarios });
    httpMock.expectOne(`${API}/publicaciones`)
      .flush({ publicaciones });
    httpMock.expectOne(`${API}/comments`)
      .flush({ data: comentarios });
    httpMock.expectOne(`${API}/health`)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });

    fixture.detectChanges();

    expect(component.serverStatus()).toBe('offline');
    expect(fixture.nativeElement.textContent).toContain('Sin conexión');
  });

  it('deberia cambiar entre todas las pestanas desde la navegacion', () => {
    responderCargaInicial();

    const botones = Array.from(
      fixture.nativeElement.querySelectorAll('.admin-tabs button')
    ) as HTMLButtonElement[];

    expect(botones.length).toBe(4);

    botones[1].click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('users');
    expect(fixture.nativeElement.textContent).toContain('Directorio de usuarios');

    botones[2].click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('products');
    expect(fixture.nativeElement.querySelector('app-crud-productos')).toBeTruthy();

    botones[3].click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('moderation');
    expect(fixture.nativeElement.textContent).toContain('Comentarios');

    botones[0].click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('overview');
    expect(fixture.nativeElement.textContent).toContain('Operación con trazabilidad');
  });

  it('deberia navegar desde los botones de gestion del resumen', () => {
    responderCargaInicial();

    let botones = fixture.nativeElement.querySelectorAll('.admin-note button');
    (botones[0] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('users');

    component.selectTab('overview');
    fixture.detectChanges();

    botones = fixture.nativeElement.querySelectorAll('.admin-note button');
    (botones[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('products');

    component.selectTab('overview');
    fixture.detectChanges();

    botones = fixture.nativeElement.querySelectorAll('.admin-note button');
    (botones[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedTab()).toBe('moderation');
  });
  it('deberia identificar al usuario administrador actual', () => {
    responderCargaInicial();

    expect(component.isCurrentUser(usuarios[0])).toBe(true);
    expect(component.isCurrentUser(usuarios[1])).toBe(false);

    authMock.currentUser.set(null as any);
    expect(component.isCurrentUser(usuarios[0])).toBe(false);
  });

  it('deberia mostrar el directorio y las acciones de usuarios', () => {
    responderCargaInicial();
    component.selectTab('users');
    fixture.detectChanges();

    const filas = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(filas.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Andres');
    expect(fixture.nativeElement.textContent).toContain('admin@correo.com');
    expect(fixture.nativeElement.textContent).toContain('Ana');
    expect(fixture.nativeElement.textContent).toContain('ana@correo.com');

    const botones = fixture.nativeElement.querySelectorAll('.row-actions button');
    expect(botones.length).toBe(4);
    expect((botones[0] as HTMLButtonElement).disabled).toBe(true);
    expect((botones[1] as HTMLButtonElement).disabled).toBe(true);
    expect((botones[2] as HTMLButtonElement).disabled).toBe(false);
    expect((botones[3] as HTMLButtonElement).disabled).toBe(false);
  });

  it('deberia mostrar el estado activo por defecto cuando no viene definido', () => {
    const usuariosSinEstado = [{
      _id: '3',
      name: 'Luis',
      email: 'luis@correo.com',
      rol: 'user' as const
    }];

    responderCargaInicial(usuariosSinEstado);
    component.selectTab('users');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('activo');
  });

  it('deberia mostrar el estado vacio cuando no hay usuarios', () => {
    responderCargaInicial([]);
    component.selectTab('users');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No hay usuarios para mostrar');
  });

  it('deberia mostrar el formulario al pulsar crear usuario y ocultarlo al cancelar', () => {
    responderCargaInicial();
    component.selectTab('users');
    fixture.detectChanges();

    const crear = fixture.nativeElement.querySelector('.table-actions .btn-primary') as HTMLButtonElement;
    crear.click();
    fixture.detectChanges();

    expect(component.showCreateUser()).toBe(true);
    expect(fixture.nativeElement.querySelector('.create-user-form')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Crear usuario estándar');
    expect(fixture.nativeElement.querySelector('#new-name')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#new-email')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#new-password')).toBeTruthy();

    crear.click();
    fixture.detectChanges();

    expect(component.showCreateUser()).toBe(false);
    expect(fixture.nativeElement.querySelector('.create-user-form')).toBeNull();
  });

  it('deberia impedir crear un usuario sin datos desde el formulario', () => {
    responderCargaInicial();
    component.selectTab('users');
    component.toggleCreateUser();
    fixture.detectChanges();

    const formulario = fixture.nativeElement.querySelector('.create-user-form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(component.error()).toContain('Completa nombre');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    httpMock.expectNone(`${API}/usuarios`);
  });

  it('deberia crear un usuario desde el formulario y refrescar el directorio', () => {
    responderCargaInicial();
    component.selectTab('users');
    component.toggleCreateUser();
    component.newUser = {
      name: ' Nuevo usuario ',
      email: ' NUEVO@CORREO.COM ',
      password: '12345678'
    };
    fixture.detectChanges();

    const formulario = fixture.nativeElement.querySelector('.create-user-form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    const req = httpMock.expectOne(`${API}/usuarios`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'Nuevo usuario',
      email: 'nuevo@correo.com',
      password: '12345678'
    });
    req.flush({ result: 'fine' });

    httpMock.expectOne(`${API}/usuario/admin/all`).flush({ users: usuarios });
    fixture.detectChanges();

    expect(component.notice()).toBe('Usuario creado correctamente.');
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent)
      .toContain('Usuario creado correctamente.');
    expect(component.showCreateUser()).toBe(false);
    expect(component.newUser.name).toBe('');
  });

  it('deberia mostrar error cuando falla la creacion de usuario', () => {
    responderCargaInicial();
    component.newUser = {
      name: 'Nuevo usuario',
      email: 'nuevo@correo.com',
      password: '12345678'
    };

    component.createUser();
    httpMock.expectOne(`${API}/usuarios`).flush(
      { message: 'Correo ya registrado' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(component.error()).toBe('Correo ya registrado');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
  });

  it('deberia activar un usuario inactivo desde la tabla', () => {
    responderCargaInicial();
    component.selectTab('users');
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelectorAll('.row-actions button')[2] as HTMLButtonElement;
    boton.click();

    const req = httpMock.expectOne(`${API}/usuarios/2`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ estado: 'activo' });
    req.flush({ result: 'fine' });

    httpMock.expectOne(`${API}/usuario/admin/all`).flush({ users: usuarios });
    fixture.detectChanges();

    expect(component.notice()).toBe('Estado actualizado: activo.');
  });

  it('deberia mostrar error cuando falla el cambio de estado', () => {
    responderCargaInicial();

    component.toggleUserStatus(usuarios[1]);
    httpMock.expectOne(`${API}/usuarios/2`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();

    expect(component.error()).toBe('No fue posible actualizar el estado del usuario.');
  });

  it('deberia eliminar un usuario mediante la tabla cuando se confirma', () => {
    responderCargaInicial();
    component.selectTab('users');
    fixture.detectChanges();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const boton = fixture.nativeElement.querySelectorAll('.row-actions button')[3] as HTMLButtonElement;
    boton.click();

    const req = httpMock.expectOne(`${API}/usuarios/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ result: 'fine' });

    httpMock.expectOne(`${API}/usuario/admin/all`).flush({ users: [usuarios[0]] });
    fixture.detectChanges();

    expect(component.users().length).toBe(1);
    expect(component.notice()).toBe('Usuario eliminado.');
  });

  it('no deberia eliminar un usuario si se cancela la confirmacion', () => {
    responderCargaInicial();
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteUser(usuarios[1]);

    httpMock.expectNone(`${API}/usuarios/2`);
    expect(component.users().length).toBe(2);
  });

  it('deberia manejar el error al eliminar un usuario', () => {
    responderCargaInicial();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteUser(usuarios[1]);
    httpMock.expectOne(`${API}/usuarios/2`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );

    expect(component.error()).toBe('No fue posible eliminar el usuario.');
  });

  it('deberia mostrar publicaciones y comentarios vacios', () => {
    responderCargaInicial(usuarios, [], []);
    component.selectTab('moderation');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No hay publicaciones para moderar.');
    expect(fixture.nativeElement.textContent).toContain('No hay comentarios para moderar.');
  });

  it('deberia usar textos alternativos cuando la publicacion no tiene autor', () => {
    responderCargaInicial(usuarios, [{
      _id: 'p2',
      contenido: 'Publicacion sin autor',
      categoria: 'arte'
    }], [{
      _id: 'c2',
      texto: 'Comentario sin autor'
    }]);

    component.selectTab('moderation');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Miembro KEFEX');
    expect(fixture.nativeElement.textContent).toContain('Publicacion sin autor');
    expect(fixture.nativeElement.textContent).toContain('Comentario sin autor');
  });

  it('deberia eliminar una publicacion desde moderacion', () => {
    responderCargaInicial();
    component.selectTab('moderation');
    fixture.detectChanges();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const boton = fixture.nativeElement.querySelector('.moderation-panel .moderation-item button') as HTMLButtonElement;
    boton.click();

    const req = httpMock.expectOne(`${API}/publicaciones/p1`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ result: 'fine' });
    fixture.detectChanges();

    expect(component.publications()).toEqual([]);
    expect(component.notice()).toBe('Publicación eliminada.');
  });

  it('no deberia eliminar una publicacion si se cancela', () => {
    responderCargaInicial();
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deletePublication(publicaciones[0]);

    httpMock.expectNone(`${API}/publicaciones/p1`);
    expect(component.publications()).toEqual(publicaciones);
  });

  it('deberia mostrar error cuando falla la eliminacion de una publicacion', () => {
    responderCargaInicial();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deletePublication(publicaciones[0]);
    httpMock.expectOne(`${API}/publicaciones/p1`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );

    expect(component.error()).toBe('No fue posible eliminar la publicación.');
  });

  it('deberia eliminar un comentario desde moderacion', () => {
    responderCargaInicial();
    component.selectTab('moderation');
    fixture.detectChanges();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const botones = fixture.nativeElement.querySelectorAll('.moderation-panel .moderation-item button');
    (botones[1] as HTMLButtonElement).click();

    const req = httpMock.expectOne(`${API}/comments/c1`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ result: 'fine' });
    fixture.detectChanges();

    expect(component.comments()).toEqual([]);
    expect(component.notice()).toBe('Comentario eliminado.');
  });

  it('no deberia eliminar un comentario si se cancela', () => {
    responderCargaInicial();
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteComment(comentarios[0]);

    httpMock.expectNone(`${API}/comments/c1`);
    expect(component.comments()).toEqual(comentarios);
  });

  it('deberia mostrar error cuando falla la eliminacion de un comentario', () => {
    responderCargaInicial();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteComment(comentarios[0]);
    httpMock.expectOne(`${API}/comments/c1`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );

    expect(component.error()).toBe('No fue posible eliminar el comentario.');
  });

  it('deberia permitir reintentar las cargas desde el aviso de error', () => {
    httpMock.expectOne(`${API}/usuario/admin/all`).flush(
      { error: 'Acceso denegado' },
      { status: 403, statusText: 'Forbidden' }
    );
    httpMock.expectOne(`${API}/publicaciones`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    httpMock.expectOne(`${API}/comments`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    httpMock.expectOne(`${API}/health`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();

    const reintentar = fixture.nativeElement.querySelector('.admin-alert button') as HTMLButtonElement;
    reintentar.click();

    httpMock.expectOne(`${API}/usuario/admin/all`).flush({ users: usuarios });
    httpMock.expectOne(`${API}/publicaciones`).flush({ publicaciones });
    httpMock.expectOne(`${API}/comments`).flush({ data: comentarios });
    httpMock.expectOne(`${API}/health`).flush({ status: 'ok' });
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.users()).toEqual(usuarios);
    expect(component.publications()).toEqual(publicaciones);
    expect(component.comments()).toEqual(comentarios);
    expect(component.serverStatus()).toBe('online');
  });

  it('deberia manejar respuestas vacias al cargar usuarios y moderacion', () => {
    httpMock.expectOne(`${API}/usuario/admin/all`).flush({});
    httpMock.expectOne(`${API}/publicaciones`).flush({});
    httpMock.expectOne(`${API}/comments`).flush({});
    httpMock.expectOne(`${API}/health`).flush({ status: 'unknown' });
    fixture.detectChanges();

    expect(component.users()).toEqual([]);
    expect(component.publications()).toEqual([]);
    expect(component.comments()).toEqual([]);
    expect(component.serverStatus()).toBe('offline');
  });

  it('deberia mostrar error cuando falla la carga de usuarios', () => {
    httpMock.expectOne(`${API}/usuario/admin/all`).flush(
      { error: 'Acceso denegado' },
      { status: 403, statusText: 'Forbidden' }
    );
    httpMock.expectOne(`${API}/publicaciones`).flush({ publicaciones });
    httpMock.expectOne(`${API}/comments`).flush({ data: comentarios });
    httpMock.expectOne(`${API}/health`).flush({ status: 'ok' });
    fixture.detectChanges();

    expect(component.error()).toBe('Acceso denegado');
    expect(component.loading()).toBe(false);
  });

  it('deberia mostrar el error generico si falla la carga de usuarios sin mensaje', () => {
    httpMock.expectOne(`${API}/usuario/admin/all`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    httpMock.expectOne(`${API}/publicaciones`).flush({ publicaciones });
    httpMock.expectOne(`${API}/comments`).flush({ data: comentarios });
    httpMock.expectOne(`${API}/health`).flush({ status: 'ok' });
    fixture.detectChanges();

    expect(component.error()).toContain('No fue posible cargar los usuarios');
  });

  it('deberia mostrar errores de carga de publicaciones y comentarios', () => {
    httpMock.expectOne(`${API}/usuario/admin/all`).flush({ users: usuarios });
    httpMock.expectOne(`${API}/publicaciones`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    httpMock.expectOne(`${API}/comments`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    httpMock.expectOne(`${API}/health`).flush({ status: 'ok' });
    fixture.detectChanges();

    expect(component.publications()).toEqual([]);
    expect(component.comments()).toEqual([]);
    expect(component.moderationLoading()).toBe(false);
    expect(component.error()).toBe('No fue posible cargar los comentarios para moderación.');
  });

  it('deberia alternar la creacion de usuarios desde el metodo', () => {
    responderCargaInicial();

    expect(component.showCreateUser()).toBe(false);
    component.toggleCreateUser();
    expect(component.showCreateUser()).toBe(true);
    component.toggleCreateUser();
    expect(component.showCreateUser()).toBe(false);
  });
});
