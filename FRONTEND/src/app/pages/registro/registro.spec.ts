import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { RegistroComponent } from './registro';
import { AuthService } from '../../core/services/auth.service';

describe('RegistroComponent', () => {
  let component: RegistroComponent;
  let fixture: ComponentFixture<RegistroComponent>;
  let router: Router;

  const authMock = {
    register: vi.fn()
  };

  function llenarFormulario() {
    component.form.setValue({
      name: 'Andres',
      email: 'andres@correo.com',
      password: '12345678',
      confirmPassword: '12345678'
    });
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [RegistroComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate')
      .mockResolvedValue(true);

    fixture = TestBed.createComponent(RegistroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente registro', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Formulario inicial
  it('deberia iniciar con el formulario invalido', () => {
    expect(component.form.invalid).toBe(true);
  });

  // PRUEBA 3: Nombre invalido
  it('deberia rechazar un nombre demasiado corto', () => {
    llenarFormulario();

    component.form.controls.name.setValue('A');

    expect(component.form.controls.name.invalid)
      .toBe(true);
  });

  // PRUEBA 4: Correo invalido
  it('deberia rechazar un correo incorrecto', () => {
    llenarFormulario();

    component.form.controls.email.setValue('correo');

    expect(component.form.controls.email.invalid)
      .toBe(true);
  });

  // PRUEBA 5: Contrasena corta
  it('deberia exigir una contrasena de 8 caracteres', () => {
    llenarFormulario();

    component.form.controls.password.setValue('123');

    expect(component.form.controls.password.invalid)
      .toBe(true);
  });

  // PRUEBA 6: Formulario valido
  it('deberia aceptar los datos correctos', () => {
    llenarFormulario();

    expect(component.form.valid).toBe(true);
  });

  // PRUEBA 7: Campos vacios
  it('no deberia registrar un formulario invalido', () => {
    component.submit();

    expect(authMock.register).not.toHaveBeenCalled();

    expect(component.errorMessage)
      .toContain('Revisa los campos');

    expect(component.form.controls.name.touched)
      .toBe(true);
  });

  // PRUEBA 8: Contrasenas diferentes
  it('deberia rechazar contrasenas que no coinciden', () => {
    llenarFormulario();

    component.form.controls.confirmPassword
      .setValue('87654321');

    component.submit();

    expect(component.errorMessage)
      .toBe('Las contraseñas no coinciden.');

    expect(authMock.register).not.toHaveBeenCalled();
  });

  // PRUEBA 9: Registro exitoso
  it('deberia registrar al usuario correctamente', () => {
    vi.useFakeTimers();

    llenarFormulario();

    authMock.register.mockReturnValue(of({
      result: 'fine'
    }));

    component.submit();

    expect(authMock.register).toHaveBeenCalledWith({
      name: 'Andres',
      email: 'andres@correo.com',
      password: '12345678'
    });

    expect(component.successMessage)
      .toContain('Cuenta creada');

    expect(component.isSubmitting).toBe(false);

    vi.advanceTimersByTime(900);

    expect(router.navigate)
      .toHaveBeenCalledWith(['/login']);
  });

  // PRUEBA 10: Error del servidor
  it('deberia mostrar un error si el correo ya existe', () => {
    llenarFormulario();

    authMock.register.mockReturnValue(
      throwError(() => ({
        error: { message: 'El correo ya existe' }
      }))
    );

    component.submit();

    expect(component.errorMessage)
      .toBe('El correo ya existe');

    expect(component.isSubmitting).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // PRUEBA 11: Estado de carga
  it('deberia controlar el estado de carga del registro', () => {
    vi.useFakeTimers();

    llenarFormulario();

    const respuesta = new Subject<any>();

    authMock.register.mockReturnValue(respuesta);

    component.submit();

    expect(component.isSubmitting).toBe(true);

    respuesta.next({ result: 'fine' });
    respuesta.complete();

    expect(component.isSubmitting).toBe(false);

    vi.advanceTimersByTime(900);
  });

  // PRUEBA 12: Renderizado HTML
  it('deberia mostrar el formulario de registro', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('form')).not.toBeNull();

    expect(
      html.querySelectorAll('input[type="password"]').length
    ).toBe(2);
  });
});