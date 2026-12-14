import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth-guard';

describe('authGuard', () => {
  let authMock: {
    isAuthenticated: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    createUrlTree: ReturnType<typeof vi.fn>;
  };

  const state = { url: '/perfil?tab=datos' } as RouterStateSnapshot;
  const route = {} as ActivatedRouteSnapshot;

  beforeEach(() => {
    authMock = {
      isAuthenticated: vi.fn(),
    };

    routerMock = {
      createUrlTree: vi.fn().mockReturnValue({ redirect: '/login' } as unknown as UrlTree),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authMock },
        { provide: Router, useValue: routerMock },
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function executeGuard() {
    return TestBed.runInInjectionContext(() => authGuard(route, state));
  }

  it('debería permitir el acceso cuando el usuario está autenticado', () => {
    authMock.isAuthenticated.mockReturnValue(true);

    expect(executeGuard()).toBe(true);
    expect(authMock.isAuthenticated).toHaveBeenCalledOnce();
    expect(routerMock.createUrlTree).not.toHaveBeenCalled();
  });

  it('debería redirigir al login cuando el usuario no está autenticado', () => {
    const loginTree = { redirect: '/login' } as unknown as UrlTree;
    routerMock.createUrlTree.mockReturnValue(loginTree);
    authMock.isAuthenticated.mockReturnValue(false);

    expect(executeGuard()).toBe(loginTree);
    expect(authMock.isAuthenticated).toHaveBeenCalledOnce();
    expect(routerMock.createUrlTree).toHaveBeenCalledOnce();
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: state.url } },
    );
  });
});
