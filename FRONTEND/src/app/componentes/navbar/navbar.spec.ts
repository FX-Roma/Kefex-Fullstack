import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { NavbarComponent } from './navbar';
import { AuthService } from '../../core/services/auth.service';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let router: Router;

  const authMock = {
    logout: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock }
      ]
    }).overrideComponent(NavbarComponent, {
      set: { template: '' }
    }).compileComponents();

    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component = TestBed.createComponent(
      NavbarComponent
    ).componentInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente navbar', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado inicial
  it('deberia iniciar con el menu movil cerrado', () => {
    expect(component.isMobileMenuOpen()).toBe(false);
    expect(component.isScrolled()).toBe(false);
  });

  // PRUEBA 3: Abrir menu
  it('deberia abrir el menu movil', () => {
    component.toggleMobileMenu();

    expect(component.isMobileMenuOpen()).toBe(true);
  });

  // PRUEBA 4: Alternar menu
  it('deberia cerrar el menu al pulsar nuevamente', () => {
    component.toggleMobileMenu();
    component.toggleMobileMenu();

    expect(component.isMobileMenuOpen()).toBe(false);
  });

  // PRUEBA 5: Cerrar menu
  it('deberia cerrar el menu directamente', () => {
    component.isMobileMenuOpen.set(true);
    component.closeMobileMenu();

    expect(component.isMobileMenuOpen()).toBe(false);
  });

  // PRUEBA 6: Rutas principales
  it('deberia contener las rutas principales', () => {
    expect(component.navItems.map(item => item.route))
      .toEqual(['/', '/explorar', '/foro']);
  });

  // PRUEBA 7: Scroll
  it('deberia detectar el desplazamiento de pantalla', () => {
    vi.stubGlobal('scrollY', 100);

    component.onWindowScroll();

    expect(component.isScrolled()).toBe(true);
  });

  // PRUEBA 8: Sin desplazamiento
  it('deberia desactivar el estado de scroll al regresar arriba', () => {
    component.isScrolled.set(true);

    vi.stubGlobal('scrollY', 0);

    component.onWindowScroll();

    expect(component.isScrolled()).toBe(false);
  });

  // PRUEBA 9: Cerrar sesion
  it('deberia cerrar sesion y navegar al login', () => {
    component.isMobileMenuOpen.set(true);

    component.handleLogout();

    expect(authMock.logout).toHaveBeenCalledTimes(1);
    expect(component.isMobileMenuOpen()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});