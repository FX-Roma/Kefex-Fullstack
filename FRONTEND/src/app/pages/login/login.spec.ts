import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { LoginComponent } from './login';
import { AuthService } from '../../core/services/auth.service';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let router: Router;

  const authMock = {
    login: vi.fn(),
    setToken: vi.fn(),
    decodeToken: vi.fn()
  };

  function llenarFormulario() {
    component.credentialsForm.setValue({
      username: 'andres@correo.com',
      password: '12345678'
    });
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigateByUrl')
      .mockResolvedValue(true);

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  // PRUEBA 1: Creacion del componente
  it('deberia crear el componente login', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Formulario vacio
  it('deberia iniciar con el formulario invalido', () => {
    expect(component.credentialsForm.invalid).toBe(true);
  });

  // PRUEBA 3: Correo invalido
  it('deberia rechazar un correo invalido', () => {
    component.credentialsForm.setValue({
      username: 'correo-invalido',
      password: '12345678'
    });

    expect(component.credentialsForm.invalid).toBe(true);
  });

  // PRUEBA 4: Formulario valido
  it('deberia aceptar credenciales validas', () => {
    llenarFormulario();

    expect(component.credentialsForm.valid).toBe(true);
  });

  // PRUEBA 5: Bloquear formulario invalido
  it('no deberia iniciar sesion con campos vacios', () => {
    component.handleSubmit();

    expect(authMock.login).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain(
      'Por favor completa'
    );
  });

  // PRUEBA 6: Login usuario normal
  it('deberia iniciar sesion y navegar al home', () => {
    llenarFormulario();

    authMock.login.mockReturnValue(of({
      result: 'fine',
      data: 'token-prueba'
    }));

    authMock.decodeToken.mockReturnValue({
      rol: 'user'
    });

    component.handleSubmit();

    expect(authMock.login).toHaveBeenCalledWith({
      username: 'andres@correo.com',
      password: '12345678'
    });

    expect(authMock.setToken)
      .toHaveBeenCalledWith('token-prueba');

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/');

    expect(component.isSubmitting).toBe(false);
  });

  // PRUEBA 7: Login administrador
  it('deberia redirigir al administrador a /admin', () => {
    llenarFormulario();

    authMock.login.mockReturnValue(of({
      result: 'fine',
      data: 'token-admin'
    }));

    authMock.decodeToken.mockReturnValue({
      rol: 'admin'
    });

    component.handleSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/admin');
  });

  // PRUEBA 8: Retornar a la ruta solicitada
  it('deberia navegar al returnUrl despues del login', () => {
    llenarFormulario();

    const urlTree = router.parseUrl(
      '/login?returnUrl=%2Fcarrito'
    );

    vi.spyOn(router, 'parseUrl')
      .mockReturnValue(urlTree);

    authMock.login.mockReturnValue(of({
      result: 'fine',
      data: 'token-prueba'
    }));

    authMock.decodeToken.mockReturnValue({
      rol: 'user'
    });

    component.handleSubmit();

    expect(router.navigateByUrl)
      .toHaveBeenCalledWith('/carrito');
  });

  // PRUEBA 9: Credenciales incorrectas
  it('deberia mostrar un error si el login es rechazado', () => {
    llenarFormulario();

    authMock.login.mockReturnValue(of({
      result: 'error',
      message: 'Credenciales incorrectas'
    }));

    component.handleSubmit();

    expect(component.errorMessage)
      .toBe('Credenciales incorrectas');

    expect(authMock.setToken).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  // PRUEBA 10: Error HTTP
  it('deberia manejar errores de conexion', () => {
    llenarFormulario();

    authMock.login.mockReturnValue(
      throwError(() => ({
        error: { message: 'Servidor no disponible' }
      }))
    );

    component.handleSubmit();

    expect(component.errorMessage)
      .toBe('Servidor no disponible');

    expect(component.isSubmitting).toBe(false);
  });

  // PRUEBA 11: Estado de carga
  it('deberia activar y desactivar el estado de carga', () => {
    llenarFormulario();

    const respuesta = new Subject<any>();

    authMock.login.mockReturnValue(respuesta);

    component.handleSubmit();

    expect(component.isSubmitting).toBe(true);

    respuesta.next({
      result: 'error',
      message: 'Login rechazado'
    });

    respuesta.complete();

    expect(component.isSubmitting).toBe(false);
  });

  // PRUEBA 12: Renderizado HTML
  it('deberia renderizar el formulario de inicio de sesion', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('form')).not.toBeNull();

    expect(
      html.querySelector('input[type="password"]')
    ).not.toBeNull();
  });
});