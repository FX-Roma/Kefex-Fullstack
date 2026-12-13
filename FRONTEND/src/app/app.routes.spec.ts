import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { routes } from './app.routes';
import { authGuard } from './core/guards/auth-guard';
import { adminGuard } from './core/guards/admin-guard';
import { AuthService } from './core/services/auth.service';

@Component({
  standalone: true,
  template: '<h1>Pagina de prueba</h1>'
})
class PaginaPrueba {}

describe('Navegacion y acceso segun rol', () => {
  const authMock = {
    isAuthenticated: vi.fn(),
    getUserRole: vi.fn()
  };

  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();

    authMock.isAuthenticated.mockReturnValue(false);
    authMock.getUserRole.mockReturnValue(null);

    // Conservamos las rutas y guards reales.
    // Reemplazamos las vistas por un componente de prueba.
    const rutasPrueba = routes.map(ruta => {
      if (ruta.loadComponent) {
        const { loadComponent, ...resto } = ruta;

        return {
          ...resto,
          component: PaginaPrueba
        };
      }

      return ruta;
    });

    TestBed.configureTestingModule({
      providers: [
        provideRouter(rutasPrueba),
        { provide: AuthService, useValue: authMock }
      ]
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  // PRUEBA 1: Ruta admin protegida
  it('deberia proteger la ruta admin con adminGuard', () => {
    const ruta = routes.find(r => r.path === 'admin');

    expect(ruta?.canActivate).toContain(adminGuard);
  });

  // PRUEBA 2: Rutas privadas
  it('deberia proteger perfil, carrito y favoritos', () => {
    const privadas = [
      'perfil',
      'profile',
      'carrito',
      'favoritos'
    ];

    privadas.forEach(path => {
      const ruta = routes.find(r => r.path === path);

      expect(ruta?.canActivate).toContain(authGuard);
    });
  });

  // PRUEBA 3: Rutas publicas
  it('deberia permitir rutas publicas sin guard', () => {
    const publicas = [
      '',
      'login',
      'registro',
      'tienda',
      'explorar',
      'foro'
    ];

    publicas.forEach(path => {
      const ruta = routes.find(r => r.path === path);

      expect(ruta).toBeDefined();
      expect(ruta?.canActivate ?? []).toEqual([]);
    });
  });

  // PRUEBA 4: Invitado en tienda
  it('deberia permitir visitar la tienda sin sesion', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/tienda');

    expect(TestBed.inject(Router).url).toBe('/tienda');
  });

  // PRUEBA 5: Invitado en perfil
  it('deberia redirigir al login al visitar perfil sin sesion', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/perfil');

    const router = TestBed.inject(Router);

    expect(router.url).toContain('/login');

    expect(
      router.parseUrl(router.url).queryParams['returnUrl']
    ).toBe('/perfil');
  });

  // PRUEBA 6: Invitado en carrito
  it('deberia bloquear el carrito sin autenticacion', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/carrito');

    const router = TestBed.inject(Router);

    expect(router.url).toContain('/login');

    expect(
      router.parseUrl(router.url).queryParams['returnUrl']
    ).toBe('/carrito');
  });

  // PRUEBA 7: Usuario autenticado
  it('deberia permitir el acceso al perfil con sesion', async () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('user');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/perfil');

    expect(TestBed.inject(Router).url).toBe('/perfil');
  });

  // PRUEBA 8: Usuario sin permisos administrativos
  it('deberia impedir que un usuario normal entre a admin', async () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('user');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin');

    expect(TestBed.inject(Router).url).toBe('/');
  });

  // PRUEBA 9: Administrador
  it('deberia permitir el acceso al panel administrativo', async () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('admin');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin');

    expect(TestBed.inject(Router).url).toBe('/admin');
  });

  // PRUEBA 10: Invitado en admin
  it('deberia redirigir al login si admin no tiene sesion', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin');

    const router = TestBed.inject(Router);

    expect(router.url).toContain('/login');

    expect(
      router.parseUrl(router.url).queryParams['returnUrl']
    ).toBe('/admin');
  });

  // PRUEBA 11: Favoritos con sesion
  it('deberia permitir favoritos a un usuario autenticado', async () => {
    authMock.isAuthenticated.mockReturnValue(true);
    authMock.getUserRole.mockReturnValue('user');

    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/favoritos');

    expect(TestBed.inject(Router).url).toBe('/favoritos');
  });

  // PRUEBA 12: Ruta inexistente
  it('deberia redirigir al home una ruta inexistente', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/ruta-inexistente');

    expect(TestBed.inject(Router).url).toBe('/');
  });
});