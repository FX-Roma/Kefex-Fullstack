import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';

import { AdminComponent } from './admin';
import { AuthService } from '../../core/services/auth.service';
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
      categoria: 'diseno'
    }
  ];

  const comentarios = [
    {
      _id: 'c1',
      texto: 'Comentario de prueba'
    }
  ];

  const authMock = {
    currentUser: signal({
      id: '1',
      rol: 'admin'
    })
  };

  function responderCargaInicial() {
    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush({ users: usuarios });

    httpMock.expectOne(`${API}/publicaciones`)
      .flush({ publicaciones });

    httpMock.expectOne(`${API}/comments`)
      .flush({ data: comentarios });

    httpMock.expectOne(`${API}/health`)
      .flush({ status: 'ok' });
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el panel administrativo', () => {
    responderCargaInicial();

    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado de carga
  it('deberia controlar el estado de carga inicial', () => {
    expect(component.loading()).toBe(true);
    expect(component.moderationLoading()).toBe(true);

    responderCargaInicial();

    expect(component.loading()).toBe(false);
    expect(component.moderationLoading()).toBe(false);
  });

  // PRUEBA 3: Cargar usuarios
  it('deberia cargar los usuarios del sistema', () => {
    responderCargaInicial();

    expect(component.users().length).toBe(2);
    expect(component.users()).toEqual(usuarios);
  });

  // PRUEBA 4: Contar administradores
  it('deberia contar correctamente los administradores', () => {
    responderCargaInicial();

    expect(component.admins).toBe(1);
  });

  // PRUEBA 5: Usuarios activos
  it('deberia contar correctamente los usuarios activos', () => {
    responderCargaInicial();

    expect(component.activeUsers).toBe(1);
  });

  // PRUEBA 6: Moderacion
  it('deberia cargar publicaciones y comentarios', () => {
    responderCargaInicial();

    expect(component.publications()).toEqual(publicaciones);
    expect(component.comments()).toEqual(comentarios);
  });

  // PRUEBA 7: Estado del servidor
  it('deberia mostrar el servidor en linea', () => {
    responderCargaInicial();

    expect(component.serverStatus()).toBe('online');
  });

  // PRUEBA 8: Servidor desconectado
  it('deberia detectar un servidor desconectado', () => {
    responderCargaInicial();

    component.checkServer();

    httpMock.expectOne(`${API}/health`)
      .flush(null, {
        status: 503,
        statusText: 'Service Unavailable'
      });

    expect(component.serverStatus()).toBe('offline');
  });

  // PRUEBA 9: Navegacion entre pestanas
  it('deberia cambiar las pestanas administrativas', () => {
    responderCargaInicial();

    expect(component.selectedTab()).toBe('overview');

    component.selectTab('users');
    expect(component.selectedTab()).toBe('users');

    component.selectTab('moderation');
    expect(component.selectedTab()).toBe('moderation');

    component.selectTab('products');
    expect(component.selectedTab()).toBe('products');
  });

  // PRUEBA 10: Usuario actual
  it('deberia identificar al administrador actual', () => {
    responderCargaInicial();

    expect(component.isCurrentUser(usuarios[0])).toBe(true);
    expect(component.isCurrentUser(usuarios[1])).toBe(false);
  });

  // PRUEBA 11: Mostrar formulario
  it('deberia mostrar y ocultar el formulario de usuario', () => {
    responderCargaInicial();

    expect(component.showCreateUser()).toBe(false);

    component.toggleCreateUser();
    expect(component.showCreateUser()).toBe(true);

    component.toggleCreateUser();
    expect(component.showCreateUser()).toBe(false);
  });

  // PRUEBA 12: Validar formulario
  it('deberia impedir crear un usuario sin datos', () => {
    responderCargaInicial();

    component.createUser();

    expect(component.error()).toContain('Completa nombre');

    httpMock.expectNone(`${API}/usuarios`);
  });

  // PRUEBA 13: Crear usuario
  it('deberia crear un usuario mediante POST', () => {
    responderCargaInicial();

    component.newUser = {
      name: 'Nuevo usuario',
      email: 'NUEVO@CORREO.COM',
      password: '12345678'
    };

    component.createUser();

    const req = httpMock.expectOne(`${API}/usuarios`);

    expect(req.request.method).toBe('POST');

    expect(req.request.body).toEqual({
      name: 'Nuevo usuario',
      email: 'nuevo@correo.com',
      password: '12345678'
    });

    req.flush({ result: 'fine' });

    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush({ users: usuarios });

    expect(component.notice())
      .toBe('Usuario creado correctamente.');

    expect(component.showCreateUser()).toBe(false);
    expect(component.newUser.name).toBe('');
  });

  // PRUEBA 14: Cambiar estado de usuario
  it('deberia activar un usuario inactivo', () => {
    responderCargaInicial();

    component.toggleUserStatus(usuarios[1]);

    const req = httpMock.expectOne(`${API}/usuarios/2`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      estado: 'activo'
    });

    req.flush({ result: 'fine' });

    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush({ users: usuarios });

    expect(component.notice())
      .toContain('Estado actualizado');
  });

  // PRUEBA 15: Eliminar usuario
  it('deberia eliminar un usuario mediante DELETE', () => {
    responderCargaInicial();

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteUser(usuarios[1]);

    const req = httpMock.expectOne(`${API}/usuarios/2`);

    expect(req.request.method).toBe('DELETE');

    req.flush({ result: 'fine' });

    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush({ users: [usuarios[0]] });

    expect(component.users().length).toBe(1);
    expect(component.notice()).toBe('Usuario eliminado.');
  });

  // PRUEBA 16: Cancelar eliminacion
  it('no deberia eliminar un usuario si se cancela', () => {
    responderCargaInicial();

    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteUser(usuarios[1]);

    httpMock.expectNone(`${API}/usuarios/2`);

    expect(component.users().length).toBe(2);
  });

  // PRUEBA 17: Eliminar publicacion
  it('deberia eliminar una publicacion', () => {
    responderCargaInicial();

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deletePublication(publicaciones[0]);

    const req = httpMock.expectOne(
      `${API}/publicaciones/p1`
    );

    expect(req.request.method).toBe('DELETE');

    req.flush({ result: 'fine' });

    expect(component.publications().length).toBe(0);
    expect(component.notice()).toBe('Publicación eliminada.');
  });

  // PRUEBA 18: Eliminar comentario
  it('deberia eliminar un comentario', () => {
    responderCargaInicial();

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteComment(comentarios[0]);

    const req = httpMock.expectOne(`${API}/comments/c1`);

    expect(req.request.method).toBe('DELETE');

    req.flush({ result: 'fine' });

    expect(component.comments().length).toBe(0);
    expect(component.notice()).toBe('Comentario eliminado.');
  });

  // PRUEBA 19: Error al cargar usuarios
  it('deberia manejar errores al consultar usuarios', () => {
    responderCargaInicial();

    component.loadUsers();

    httpMock.expectOne(`${API}/usuario/admin/all`)
      .flush(
        { error: 'Acceso denegado' },
        { status: 403, statusText: 'Forbidden' }
      );

    expect(component.error()).toBe('Acceso denegado');
    expect(component.loading()).toBe(false);
  });
});