import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { ProfileComponent } from './profile';
import { environment } from '../../enviroments/enviroment';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/usuario/profile`;

  const usuario = {
    id: '1',
    name: 'Ana',
    email: 'ana@correo.com',
    rol: 'user' as const,
    biografia: 'Diseño'
  };

  const authMock = {
    currentUser: signal<any>(usuario),
    logout: vi.fn(),
    changePassword: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    authMock.currentUser.set(usuario);

    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authMock
        }
      ]
    }).overrideComponent(ProfileComponent, {
      set: {
        template: ''
      }
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    component = TestBed.createComponent(
      ProfileComponent
    ).componentInstance;

    httpMock.expectOne(API).flush({
      user: usuario
    });
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente profile', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Cargar informacion
  it('deberia cargar la informacion del perfil', () => {
    expect(component.profileUser()?.name).toBe('Ana');

    expect(component.editBio).toBe('Diseño');
  });

  // PRUEBA 3: Cambiar pestana
  it('deberia cambiar a la pestana configuracion', () => {
    component.cambiarPestana('configuracion');

    expect(component.pestanaActiva())
      .toBe('configuracion');
  });

  // PRUEBA 4: Nombre vacio
  it('deberia rechazar un nombre vacio', () => {
    component.editName = ' ';

    component.saveProfile();

    expect(component.profileError())
      .toContain('vacío');

    httpMock.expectNone(API);
  });

  // PRUEBA 5: Biografia demasiado larga
  it('deberia rechazar una biografia superior a 280 caracteres', () => {
    component.editBio = 'a'.repeat(281);

    component.saveProfile();

    expect(component.profileError())
      .toContain('280');

    httpMock.expectNone(API);
  });

  // PRUEBA 6: Guardar perfil
  it('deberia actualizar el perfil mediante PUT', () => {
    component.editName = ' Ana Maria ';

    component.saveProfile();

    expect(component.saving()).toBe(true);

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('PUT');

    expect(req.request.body).toEqual({
      name: 'Ana Maria',
      biografia: 'Diseño'
    });

    req.flush({
      user: {
        ...usuario,
        name: 'Ana Maria'
      },
      message: 'Guardado'
    });

    expect(component.profileUser()?.name)
      .toBe('Ana Maria');

    expect(component.saving()).toBe(false);
  });

  // PRUEBA 7: Error al guardar
  it('deberia manejar un error al actualizar el perfil', () => {
    component.saveProfile();

    httpMock.expectOne(API).flush(
      {
        error: 'Error de prueba'
      },
      {
        status: 400,
        statusText: 'Bad Request'
      }
    );

    expect(component.profileError())
      .toBe('Error de prueba');

    expect(component.saving()).toBe(false);
  });

  // PRUEBA 8: Cerrar sesion
  it('deberia cerrar sesion y redirigir al login', () => {
    const router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate')
      .mockResolvedValue(true);

    component.logout();

    expect(authMock.logout).toHaveBeenCalled();

    expect(router.navigate)
      .toHaveBeenCalledWith(['/login']);
  });
});