import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { Credential } from '../models/credential';
import { environment } from '../../enviroments/enviroment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/auth`;

  function crearToken(
    rol: 'admin' | 'user' = 'user',
    exp = Math.floor(Date.now() / 1000) + 3600
  ): string {
    const header = btoa(JSON.stringify({
      alg: 'HS256',
      typ: 'JWT'
    }));

    const payload = btoa(JSON.stringify({
      id: '123',
      name: 'Andres',
      email: 'andres@correo.com',
      rol,
      exp
    }));

    return `${header}.${payload}.firma-falsa`;
  }

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // PRUEBA 1: Creacion del servicio
  it('deberia crearse el servicio', () => {
    expect(service).toBeTruthy();
  });

  // PRUEBA 2: Inicio de sesion
  it('deberia enviar las credenciales mediante POST', () => {
    const credenciales: Credential = {
      username: 'andres@correo.com',
      password: '123456'
    };

    const respuesta = {
      result: 'fine',
      message: 'Login exitoso',
      data: crearToken()
    };

    let resultado: any;

    service.login(credenciales).subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(`${API}/inicio-sesion`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(credenciales);

    req.flush(respuesta);

    expect(resultado).toEqual(respuesta);
  });

  // PRUEBA 3: Registro
  it('deberia registrar un usuario mediante POST', () => {
    const usuario = {
      name: 'Andres',
      email: 'andres@correo.com',
      password: '123456'
    };

    let resultado: any;

    service.register(usuario).subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(`${API}/registro`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(usuario);

    const respuesta = {
      result: 'fine',
      message: 'Usuario registrado'
    };

    req.flush(respuesta);

    expect(resultado).toEqual(respuesta);
  });

  // PRUEBA 4: Recuperar contrasena
  it('deberia solicitar la recuperacion de contrasena', () => {
    const email = 'andres@correo.com';
    let resultado: any;

    service.forgotPassword(email).subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(`${API}/forgot-password`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email });

    const respuesta = {
      result: 'fine',
      message: 'Correo enviado'
    };

    req.flush(respuesta);

    expect(resultado).toEqual(respuesta);
  });

  // PRUEBA 5: Cambiar contrasena
  it('deberia cambiar la contrasena mediante PUT', () => {
    const token = crearToken();
    service.setToken(token);

    let resultado: any;

    service.changePassword('123456', '654321')
      .subscribe(resp => {
        resultado = resp;
      });

    const req = httpMock.expectOne(`${API}/change-password`);

    expect(req.request.method).toBe('PUT');

    expect(req.request.body).toEqual({
      passwordActual: '123456',
      passwordNueva: '654321'
    });

    expect(req.request.headers.get('Authorization'))
      .toBe(`Bearer ${token}`);

    const respuesta = {
      result: 'fine',
      message: 'Contrasena actualizada'
    };

    req.flush(respuesta);

    expect(resultado).toEqual(respuesta);
  });

  // PRUEBA 6: Decodificar JWT
  it('deberia decodificar correctamente el token JWT', () => {
    const resultado = service.decodeToken(crearToken('admin'));

    expect(resultado?.id).toBe('123');
    expect(resultado?.nombre).toBe('Andres');
    expect(resultado?.rol).toBe('admin');
  });

  // PRUEBA 7: Token invalido
  it('deberia retornar null ante un token invalido', () => {
    expect(service.decodeToken('token-invalido')).toBeNull();
  });

  // PRUEBA 8: Guardar token
  it('deberia guardar el token y actualizar el usuario', () => {
    const token = crearToken();

    service.setToken(token);

    expect(localStorage.getItem('token')).toBe(token);
    expect(service.getToken()).toBe(token);
    expect(service.currentUser()?.id).toBe('123');
  });

  // PRUEBA 9: Sesion valida
  it('deberia autenticar un usuario con token vigente', () => {
    service.setToken(crearToken());

    expect(service.isAuthenticated()).toBe(true);
  });

  // PRUEBA 10: Sin sesion
  it('deberia retornar false cuando no existe token', () => {
    expect(service.isAuthenticated()).toBe(false);
  });

  // PRUEBA 11: Token vencido
  it('deberia rechazar un token expirado', () => {
    const exp = Math.floor(Date.now() / 1000) - 3600;

    service.setToken(crearToken('user', exp));

    expect(service.isAuthenticated()).toBe(false);
  });

  // PRUEBA 12: Rol administrador
  it('deberia identificar el rol administrador', () => {
    service.setToken(crearToken('admin'));

    expect(service.getUserRole()).toBe('admin');
  });

  // PRUEBA 13: Rol usuario
  it('deberia identificar el rol usuario', () => {
    service.setToken(crearToken('user'));

    expect(service.getUserRole()).toBe('user');
  });

  // PRUEBA 14: Cerrar sesion
  it('deberia eliminar el token al cerrar sesion', () => {
    service.setToken(crearToken());

    service.logout();

    expect(service.getToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getUserRole()).toBeNull();
  });

  // PRUEBA 15: Error del servidor
  it('deberia manejar un error de autenticacion HTTP', () => {
    let error: any;

    service.login({
      username: 'andres@correo.com',
      password: 'incorrecta'
    }).subscribe({
      error: err => error = err
    });

    const req = httpMock.expectOne(`${API}/inicio-sesion`);

    req.flush(
      { message: 'Credenciales incorrectas' },
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(error.status).toBe(401);
    expect(error.error.message).toBe('Credenciales incorrectas');
  });
});