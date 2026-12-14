import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { adminGuard } from './admin-guard';

describe('adminGuard', () => {
  let authMock: {
    isAuthenticated: ReturnType<typeof vi.fn>;
    getUserRole: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    createUrlTree: ReturnType<typeof vi.fn>;
  };

  const state = { url: '/admin' } as RouterStateSnapshot;
  const route = {} as ActivatedRouteSnapshot;

  beforeEach(() => {
    authMock = {
      isAuthenticated: vi.fn(),
      getUserRole: vi.fn(),
    };

    routerMock = {
      createUrlTree: vi.fn().mockReturnValue({ redirect: '/redirect' } as unknown as UrlTree),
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
    return TestBed.runInInjectionContext(() => adminGuard(route, state));
  }

  it('debería permitir el acceso cuando el usuario está autenticado y es administrador', () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('admin');

    expect(executeGuard()).toBe(true);
    expect(authMock.isAuthenticated).toHaveBeenCalledOnce();
    expect(authMock.getUserRole).toHaveBeenCalledOnce();
    expect(routerMock.createUrlTree).not.toHaveBeenCalled();
  });

  it('debería redirigir al login cuando el usuario no está autenticado', () => {
    const loginTree = { redirect: '/login' } as unknown as UrlTree;
    routerMock.createUrlTree.mockReturnValue(loginTree);
    authMock.isAuthenticated.mockReturnValue(false);

    expect(executeGuard()).toBe(loginTree);
    expect(authMock.getUserRole).not.toHaveBeenCalled();
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: state.url } },
    );
  });

  it('debería redirigir al inicio cuando el usuario está autenticado pero no es administrador', () => {
    const homeTree = { redirect: '/' } as unknown as UrlTree;
    routerMock.createUrlTree.mockReturnValue(homeTree);
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('user');

    expect(executeGuard()).toBe(homeTree);
    expect(authMock.getUserRole).toHaveBeenCalledOnce();
    expect(routerMock.createUrlTree).toHaveBeenCalledOnce();
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/']);
  });
});
