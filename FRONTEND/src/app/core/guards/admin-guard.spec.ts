import { TestBed } from '@angular/core/testing';
import { Router, CanActivateFn } from '@angular/router';
import { vi } from 'vitest';
import { adminGuard } from './admin-guard';
import { AuthService } from '../services/auth.service';

describe('adminGuard', () => {
  const authMock = {
    isAuthenticated: vi.fn(),
    getUserRole: vi.fn()
  };

  const routerMock = {
    createUrlTree: vi.fn()
  };

  const executeGuard: CanActivateFn = (...params) =>
    TestBed.runInInjectionContext(() =>
      adminGuard(...params)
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

  // PRUEBA 2: Acceso administrador
  it('deberia permitir el acceso al administrador', () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('admin');

    const resultado = executeGuard(
      {} as any,
      { url: '/admin' } as any
    );

    expect(resultado).toBe(true);
    expect(routerMock.createUrlTree).not.toHaveBeenCalled();
  });

  // PRUEBA 3: Usuario sin permisos
  it('deberia bloquear el acceso a un usuario normal', () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('user');

    const redireccion = { destino: '/' };

    routerMock.createUrlTree.mockReturnValue(redireccion);

    const resultado = executeGuard(
      {} as any,
      { url: '/admin' } as any
    );

    expect(resultado).toBe(redireccion);
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/']);
  });

  // PRUEBA 4: Usuario sin sesion
  it('deberia redirigir al login si no hay sesion', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    const redireccion = { destino: '/login' };

    routerMock.createUrlTree.mockReturnValue(redireccion);

    const resultado = executeGuard(
      {} as any,
      { url: '/admin' } as any
    );

    expect(resultado).toBe(redireccion);

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: '/admin' } }
    );

    expect(authMock.getUserRole).not.toHaveBeenCalled();
  });

  // PRUEBA 5: Usuario sin rol
  it('deberia bloquear el acceso si el usuario no tiene rol', () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue(null);

    const redireccion = { destino: '/' };

    routerMock.createUrlTree.mockReturnValue(redireccion);

    const resultado = executeGuard(
      {} as any,
      { url: '/admin' } as any
    );

    expect(resultado).toBe(redireccion);
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/']);
  });
});
