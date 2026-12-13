import { TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { Recover } from './recover';
import { AuthService } from '../../core/services/auth.service';

describe('Recover', () => {
  let component: Recover;

  const authMock = {
    forgotPassword: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    authMock.forgotPassword.mockReturnValue(of({
      message: 'Correo enviado correctamente'
    }));

    await TestBed.configureTestingModule({
      imports: [Recover],
      providers: [
        {
          provide: AuthService,
          useValue: authMock
        }
      ]
    }).overrideComponent(Recover, {
      set: { template: '' }
    }).compileComponents();

    component = TestBed.createComponent(
      Recover
    ).componentInstance;
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente de recuperacion', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado inicial
  it('deberia iniciar con los campos vacios', () => {
    expect(component.email()).toBe('');
    expect(component.mensaje()).toBe('');
    expect(component.error()).toBe('');
    expect(component.cargando()).toBe(false);
  });

  // PRUEBA 3: Correo vacio
  it('deberia rechazar una solicitud sin correo', () => {
    component.recuperarPassword();

    expect(component.error())
      .toBe('Por favor ingresa tu correo electrónico.');

    expect(authMock.forgotPassword)
      .not.toHaveBeenCalled();
  });

  // PRUEBA 4: Correo con espacios
  it('deberia rechazar un correo compuesto por espacios', () => {
    component.email.set('   ');

    component.recuperarPassword();

    expect(authMock.forgotPassword)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toContain('ingresa tu correo');
  });

  // PRUEBA 5: Recuperacion exitosa
  it('deberia solicitar la recuperacion de contrasena', () => {
    component.email.set('andres@correo.com');

    component.recuperarPassword();

    expect(authMock.forgotPassword)
      .toHaveBeenCalledWith('andres@correo.com');

    expect(component.mensaje())
      .toBe('Correo enviado correctamente');

    expect(component.cargando()).toBe(false);
    expect(component.error()).toBe('');
  });

  // PRUEBA 6: Eliminar espacios
  it('deberia eliminar espacios del correo electronico', () => {
    component.email.set('  andres@correo.com  ');

    component.recuperarPassword();

    expect(authMock.forgotPassword)
      .toHaveBeenCalledWith('andres@correo.com');
  });

  // PRUEBA 7: Estado de carga
  it('deberia controlar el estado de carga', () => {
    const respuesta = new Subject<any>();

    authMock.forgotPassword.mockReturnValue(respuesta);

    component.email.set('andres@correo.com');

    component.recuperarPassword();

    expect(component.cargando()).toBe(true);

    respuesta.next({
      message: 'Correo enviado'
    });

    respuesta.complete();

    expect(component.cargando()).toBe(false);
    expect(component.mensaje()).toBe('Correo enviado');
  });

  // PRUEBA 8: Error del servidor
  it('deberia mostrar el mensaje de error del servidor', () => {
    authMock.forgotPassword.mockReturnValue(
      throwError(() => ({
        error: { message: 'Usuario no encontrado' }
      }))
    );

    component.email.set('andres@correo.com');

    component.recuperarPassword();

    expect(component.error()).toBe('Usuario no encontrado');
    expect(component.cargando()).toBe(false);
    expect(component.mensaje()).toBe('');
  });

  // PRUEBA 9: Error generico
  it('deberia mostrar un mensaje de error predeterminado', () => {
    authMock.forgotPassword.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.email.set('andres@correo.com');

    component.recuperarPassword();

    expect(component.error())
      .toBe('No se pudo procesar la solicitud.');

    expect(component.cargando()).toBe(false);
  });

  // PRUEBA 10: Limpiar mensajes anteriores
  it('deberia limpiar los mensajes al iniciar otra solicitud', () => {
    const respuesta = new Subject<any>();

    authMock.forgotPassword.mockReturnValue(respuesta);

    component.error.set('Error anterior');
    component.mensaje.set('Mensaje anterior');
    component.email.set('andres@correo.com');

    component.recuperarPassword();

    expect(component.error()).toBe('');
    expect(component.mensaje()).toBe('');
    expect(component.cargando()).toBe(true);

    respuesta.next({ message: 'Correo enviado' });
    respuesta.complete();
  });
});