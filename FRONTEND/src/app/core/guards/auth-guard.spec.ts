import { TestBed } from '@angular/core/testing';
import { Router, CanActivateFn } from '@angular/router';
import { vi } from 'vitest';
import { authGuard } from './auth-guard';
import { AuthService } from '../services/auth.service';

describe('authGuard', () => {
  const authMock = {
    isAuthenticated: vi.fn()
  };

  const routerMock = {
    createUrlTree: vi.fn()
  };

  const executeGuard: CanActivateFn = (...params) =>
    TestBed.runInInjectionContext(() =>
      authGuard(...params)
    );

  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authMock },
        { provide: Router, useValue: routerMock }
      ]
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  // PRUEBA 1: Creacion del guard
  it('deberia crearse el guard', () => {
    expect(executeGuard).toBeTruthy();
  });

  // PRUEBA 2: Acceso permitido
  it('deberia permitir el acceso con sesion activa', () => {
    authMock.isAuthenticated.mockReturnValue(true);

    const resultado = executeGuard(
      {} as any,
      { url: '/perfil' } as any
    );

    expect(resultado).toBe(true);
    expect(routerMock.createUrlTree).not.toHaveBeenCalled();
  });

  // PRUEBA 3: Acceso bloqueado
  it('deberia redirigir al login cuando no hay sesion', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    const redireccion = { destino: '/login' };

    routerMock.createUrlTree.mockReturnValue(redireccion);

    const resultado = executeGuard(
      {} as any,
      { url: '/perfil' } as any
    );

    expect(resultado).toBe(redireccion);

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: '/perfil' } }
    );
  });

  // PRUEBA 4: Conservar ruta solicitada
  it('deberia conservar la ruta del carrito al redirigir', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    executeGuard(
      {} as any,
      { url: '/carrito' } as any
    );

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: '/carrito' } }
    );
  });
});
