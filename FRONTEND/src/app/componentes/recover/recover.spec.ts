
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { Recover } from './recover';
import { AuthService } from '../../core/services/auth.service';

describe('Recover', () => {
  let component: Recover;
  let fixture: ComponentFixture<Recover>;
  let element: HTMLElement;

  const authMock = {
    forgotPassword: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    authMock.forgotPassword.mockReturnValue(
      of({ message: 'Correo enviado correctamente' })
    );

    await TestBed.configureTestingModule({
      imports: [Recover],
      providers: [
        {
          provide: AuthService,
          useValue: authMock
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Recover);
    component = fixture.componentInstance;
    element = fixture.nativeElement;

    fixture.detectChanges();
  });

  it('deberia crear el componente de recuperacion', () => {
    expect(component).toBeTruthy();
    expect(element.querySelector('.container')).toBeTruthy();
  });

  it('deberia iniciar con los campos vacios', () => {
    expect(component.email()).toBe('');
    expect(component.mensaje()).toBe('');
    expect(component.error()).toBe('');
    expect(component.cargando()).toBe(false);
  });

  it('deberia mostrar el encabezado de recuperacion', () => {
    expect(element.querySelector('h2')?.textContent)
      .toContain('Recuperar contraseña');

    expect(element.textContent)
      .toContain('Ingresa tu correo electrónico');
  });

  it('deberia mostrar el campo de correo electronico', () => {
    const input = element.querySelector(
      '#email'
    ) as HTMLInputElement;

    expect(input).toBeTruthy();
    expect(input.type).toBe('email');
    expect(input.name).toBe('email');
    expect(input.placeholder).toBe('ejemplo@correo.com');
    expect(input.required).toBe(true);
  });

  it('deberia actualizar el correo al escribir en el campo', () => {
    const input = element.querySelector(
      '#email'
    ) as HTMLInputElement;

    input.value = 'usuario@correo.com';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.email()).toBe('usuario@correo.com');
  });

  it('deberia mostrar el boton de recuperacion', () => {
    const boton = element.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();
    expect(boton.textContent).toContain('Recuperar contraseña');
    expect(boton.disabled).toBe(false);
  });

  it('deberia mostrar el enlace para regresar al login', () => {
    const enlace = element.querySelector(
      'a[href="/login"]'
    ) as HTMLAnchorElement;

    expect(enlace).toBeTruthy();
    expect(enlace.textContent).toContain('Volver a iniciar sesión');
  });

  it('deberia rechazar una solicitud sin correo', () => {
    component.recuperarPassword();
    fixture.detectChanges();

    expect(component.error())
      .toBe('Por favor ingresa tu correo electrónico.');

    expect(authMock.forgotPassword).not.toHaveBeenCalled();
    expect(element.textContent)
      .toContain('Por favor ingresa tu correo electrónico.');
  });

  it('deberia rechazar un correo compuesto por espacios', () => {
    component.email.set('   ');

    component.recuperarPassword();
    fixture.detectChanges();

    expect(authMock.forgotPassword).not.toHaveBeenCalled();
    expect(component.error()).toContain('ingresa tu correo');
  });

  it('deberia solicitar la recuperacion de contrasena', () => {
    component.email.set('andres@correo.com');

    component.recuperarPassword();
    fixture.detectChanges();

    expect(authMock.forgotPassword)
      .toHaveBeenCalledWith('andres@correo.com');

    expect(component.mensaje())
      .toBe('Correo enviado correctamente');

    expect(component.cargando()).toBe(false);
    expect(component.error()).toBe('');
  });

  it('deberia mostrar el mensaje de exito en el HTML', () => {
    component.email.set('andres@correo.com');

    component.recuperarPassword();
    fixture.detectChanges();

    const mensaje = element.querySelector('.alert-success');

    expect(mensaje).toBeTruthy();
    expect(mensaje?.textContent)
      .toContain('Correo enviado correctamente');
  });

  it('deberia eliminar espacios del correo electronico', () => {
    component.email.set('  andres@correo.com  ');

    component.recuperarPassword();

    expect(authMock.forgotPassword)
      .toHaveBeenCalledWith('andres@correo.com');
  });

  it('deberia controlar el estado de carga', () => {
    const respuesta = new Subject<any>();

    authMock.forgotPassword.mockReturnValue(respuesta);

    component.email.set('andres@correo.com');
    component.recuperarPassword();
    fixture.detectChanges();

    expect(component.cargando()).toBe(true);

    const boton = element.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;

    expect(boton.disabled).toBe(true);
    expect(boton.textContent).toContain('Enviando...');

    respuesta.next({ message: 'Correo enviado' });
    respuesta.complete();

    fixture.detectChanges();

    expect(component.cargando()).toBe(false);
    expect(component.mensaje()).toBe('Correo enviado');
    expect(boton.disabled).toBe(false);
  });

  it('deberia mostrar el mensaje de error del servidor', () => {
    authMock.forgotPassword.mockReturnValue(
      throwError(() => ({
        error: { message: 'Usuario no encontrado' }
      }))
    );

    component.email.set('andres@correo.com');
    component.recuperarPassword();
    fixture.detectChanges();

    expect(component.error()).toBe('Usuario no encontrado');
    expect(component.cargando()).toBe(false);
    expect(component.mensaje()).toBe('');

    expect(element.querySelector('.alert-danger')?.textContent)
      .toContain('Usuario no encontrado');
  });

  it('deberia mostrar un mensaje de error predeterminado', () => {
    authMock.forgotPassword.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.email.set('andres@correo.com');
    component.recuperarPassword();
    fixture.detectChanges();

    expect(component.error())
      .toBe('No se pudo procesar la solicitud.');

    expect(component.cargando()).toBe(false);

    expect(element.querySelector('.alert-danger')?.textContent)
      .toContain('No se pudo procesar la solicitud.');
  });

  it('deberia limpiar los mensajes al iniciar otra solicitud', () => {
    const respuesta = new Subject<any>();

    authMock.forgotPassword.mockReturnValue(respuesta);

    component.error.set('Error anterior');
    component.mensaje.set('Mensaje anterior');
    component.email.set('andres@correo.com');

    component.recuperarPassword();
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.mensaje()).toBe('');
    expect(component.cargando()).toBe(true);

    expect(element.querySelector('.alert-danger')).toBeNull();
    expect(element.querySelector('.alert-success')).toBeNull();

    respuesta.next({ message: 'Correo enviado' });
    respuesta.complete();

    fixture.detectChanges();
  });

  it('deberia ejecutar recuperarPassword al enviar el formulario', () => {
    const input = element.querySelector(
      '#email'
    ) as HTMLInputElement;

    input.value = 'usuario@correo.com';
    input.dispatchEvent(new Event('input'));

    fixture.detectChanges();

    const formulario = element.querySelector(
      'form'
    ) as HTMLFormElement;

    formulario.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true
      })
    );

    fixture.detectChanges();

    expect(authMock.forgotPassword)
      .toHaveBeenCalledWith('usuario@correo.com');

    expect(component.mensaje())
      .toBe('Correo enviado correctamente');
  });

  it('deberia ocultar los mensajes cuando no hay respuesta ni error', () => {
    expect(element.querySelector('.alert-success')).toBeNull();
    expect(element.querySelector('.alert-danger')).toBeNull();
  });
});
