import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { environment } from '../../enviroments/enviroment';
import { Credential, AuthResponse } from '../models/credential';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/auth`;

  const createToken = (payload: Record<string, unknown>): string => {
    const encodedPayload = btoa(JSON.stringify(payload))
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    return `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${encodedPayload}.firma`;
  };

  const validPayload = (overrides: Record<string, unknown> = {}) => ({
    sub: 'user-123',
    nombre: 'Kevin',
    username: 'kevin',
    email: 'kevin@example.com',
    exp: Math.floor(Date.now() / 1000) + 3600,
    rol: 'user',
    ...overrides,
  });

  beforeEach(() => {
    window.localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    window.localStorage.clear();
  });

  it('debería crearse correctamente', () => {
    expect(service).toBeTruthy();
  });

  it('debería iniciar sin usuario cuando no existe un token guardado', () => {
    expect(service.currentUser()).toBeNull();
    expect(service.getToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('debería enviar las credenciales al endpoint de inicio de sesión', () => {
    const credentials: Credential = {
      username: 'kevin',
      password: 'Clave123*',
    };
    const response: AuthResponse = {
      result: 'fine',
      message: 'Inicio de sesión correcto',
      data: 'token-login',
    };

    service.login(credentials).subscribe((result) => {
      expect(result).toEqual(response);
    });

    const request = httpMock.expectOne(`${apiUrl}/inicio-sesion`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(credentials);
    request.flush(response);
  });

  it('debería enviar el correo al endpoint de recuperación de contraseña', () => {
    const response = { result: 'fine', message: 'Correo enviado' };

    service.forgotPassword('kevin@example.com').subscribe((result) => {
      expect(result).toEqual(response);
    });

    const request = httpMock.expectOne(`${apiUrl}/forgot-password`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'kevin@example.com' });
    request.flush(response);
  });

  it('debería cambiar la contraseña incluyendo el token de autorización', () => {
    const token = createToken(validPayload());
    service.setToken(token);
    const response = { result: 'fine', message: 'Contraseña actualizada' };

    service.changePassword('Anterior123*', 'Nueva123*').subscribe((result) => {
      expect(result).toEqual(response);
    });

    const request = httpMock.expectOne(`${apiUrl}/change-password`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      passwordActual: 'Anterior123*',
      passwordNueva: 'Nueva123*',
    });
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    request.flush(response);
  });

  it('debería enviar los datos al endpoint de registro', () => {
    const payload = {
      name: 'Kevin Urrego',
      email: 'kevin@example.com',
      password: 'Clave123*',
    };
    const response = { result: 'fine', message: 'Usuario registrado' };

    service.register(payload).subscribe((result) => {
      expect(result).toEqual(response);
    });

    const request = httpMock.expectOne(`${apiUrl}/registro`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush(response);
  });

  it('debería guardar el token y actualizar currentUser', () => {
    const token = createToken(validPayload());

    service.setToken(token);

    expect(service.getToken()).toBe(token);
    expect(service.currentUser()).toMatchObject({
      nombre: 'Kevin',
      username: 'kevin',
      email: 'kevin@example.com',
      rol: 'user',
    });
  });

  it('debería normalizar los campos alternativos al decodificar el token', () => {
    const token = createToken(validPayload({
      nombre: '',
      name: 'Nombre alternativo',
      username: '',
      email: 'alternativo@example.com',
      avatarUrl: '',
      avatar: 'https://example.com/avatar.png',
      biografia: '',
      rol: 'admin',
    }));

    const decoded = service.decodeToken(token);

    expect(decoded).toMatchObject({
      nombre: 'Nombre alternativo',
      username: 'alternativo@example.com',
      avatarUrl: 'https://example.com/avatar.png',
      biografia: '',
      rol: 'admin',
    });
  });

  it('debería asignar valores predeterminados cuando faltan campos opcionales', () => {
    const token = createToken(validPayload({
      nombre: '',
      name: '',
      username: '',
      email: '',
      avatarUrl: '',
      avatar: '',
      biografia: '',
      rol: 'moderator',
    }));

    expect(service.decodeToken(token)).toMatchObject({
      nombre: 'Usuario',
      username: '',
      avatarUrl: '',
      biografia: '',
      rol: 'user',
    });
  });

  it('debería devolver null cuando el token no se puede decodificar', () => {
    expect(service.decodeToken('token-invalido')).toBeNull();
  });

  it('debería autenticar un token vigente', () => {
    const token = createToken(validPayload());
    service.setToken(token);

    expect(service.isAuthenticated()).toBe(true);
  });

  it('no debería autenticar un token vencido', () => {
    const token = createToken(validPayload({
      exp: Math.floor(Date.now() / 1000) - 3600,
    }));
    service.setToken(token);

    expect(service.isAuthenticated()).toBe(false);
  });

  it('no debería autenticar cuando el token guardado es inválido', () => {
    window.localStorage.setItem('token', 'token-invalido');

    expect(service.isAuthenticated()).toBe(false);
  });

  it('debería devolver el rol admin para un administrador autenticado', () => {
    const token = createToken(validPayload({ rol: 'admin' }));
    service.setToken(token);

    expect(service.getUserRole()).toBe('admin');
  });

  it('debería devolver el rol user para un usuario autenticado', () => {
    const token = createToken(validPayload({ rol: 'user' }));
    service.setToken(token);

    expect(service.getUserRole()).toBe('user');
  });

  it('debería devolver null cuando el usuario no está autenticado', () => {
    expect(service.getUserRole()).toBeNull();
  });

  it('debería eliminar el token y limpiar currentUser al cerrar sesión', () => {
    const token = createToken(validPayload());
    service.setToken(token);

    service.logout();

    expect(service.getToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('debería recuperar currentUser desde un token vigente al inicializarse', () => {
    const token = createToken(validPayload({ nombre: 'Usuario guardado' }));
    window.localStorage.setItem('token', token);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const restoredService = TestBed.inject(AuthService);

    expect(restoredService.currentUser()).toMatchObject({
      nombre: 'Usuario guardado',
      rol: 'user',
    });
    expect(restoredService.isAuthenticated()).toBe(true);
  });

  it('debería iniciar con currentUser null cuando el token guardado está vencido', () => {
    const token = createToken(validPayload({
      exp: Math.floor(Date.now() / 1000) - 3600,
    }));
    window.localStorage.setItem('token', token);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const restoredService = TestBed.inject(AuthService);

    expect(restoredService.currentUser()).toBeNull();
  });
});
