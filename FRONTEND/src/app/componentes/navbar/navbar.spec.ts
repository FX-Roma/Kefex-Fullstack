import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Component, signal } from '@angular/core';
import { vi } from 'vitest';

import { NavbarComponent } from './navbar';
import { AuthService } from '../../core/services/auth.service';

@Component({
  standalone: true,
  template: ''
})
class DummyRouteComponent {}

describe('NavbarComponent', () => {
  let fixture: ComponentFixture<NavbarComponent>;
  let component: NavbarComponent;
  let router: Router;

  let currentUser: ReturnType<typeof signal<any>>;
  let getUserRole: ReturnType<typeof vi.fn>;
  let logout: ReturnType<typeof vi.fn>;

  const crearComponente = () => {
    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    currentUser = signal<any>(null);
    getUserRole = vi.fn().mockReturnValue('user');
    logout = vi.fn();

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([{ path: '**', component: DummyRouteComponent }]),
        {
          provide: AuthService,
          useValue: {
            currentUser,
            getUserRole,
            logout
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deberia crear el componente y mostrar la marca KEFEX', () => {
    crearComponente();

    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.brand-name').textContent)
      .toContain('KEFEX');
    expect(fixture.nativeElement.querySelector('.brand-tag').textContent)
      .toContain('TRUST THE EXPERIENCE');
  });

  it('deberia iniciar con el menu movil cerrado y sin scroll', () => {
    crearComponente();

    expect(component.isMobileMenuOpen()).toBe(false);
    expect(component.isScrolled()).toBe(false);
    expect(fixture.nativeElement.querySelector('.navbar-wrapper').classList)
      .not.toContain('scrolled');
    expect(fixture.nativeElement.querySelector('.nav-links').classList)
      .not.toContain('mobile-open');
  });

  it('deberia mostrar los enlaces de navegacion principales', () => {
    crearComponente();

    expect(component.navItems.map(item => item.route))
      .toEqual(['/', '/explorar', '/foro']);

    const links = Array.from(
      fixture.nativeElement.querySelectorAll('.nav-links .nav-item')
    ) as HTMLAnchorElement[];

    expect(links.map(link => link.textContent?.trim()))
      .toEqual(['Para ti', 'Explorar', 'Foro En Vivo', 'Tienda']);
  });

  it('deberia mostrar el distintivo En Vivo en el enlace del foro', () => {
    crearComponente();

    const badge = fixture.nativeElement.querySelector('.nav-item-badge');
    expect(badge).toBeTruthy();
    expect(badge.textContent.trim()).toBe('En Vivo');
  });

  it('deberia mostrar iniciar sesion cuando no existe un usuario', () => {
    crearComponente();

    expect(fixture.nativeElement.querySelector('.login-nav-btn'))
      .toBeTruthy();
    expect(fixture.nativeElement.querySelector('.profile-link'))
      .toBeNull();
    expect(fixture.nativeElement.querySelector('.logout-btn'))
      .toBeNull();
    expect(fixture.nativeElement.querySelector('a[routerLink="/favoritos"]'))
      .toBeNull();
    expect(fixture.nativeElement.querySelector('a[routerLink="/carrito"]'))
      .toBeNull();
  });

  it('deberia mostrar el perfil y los enlaces de usuario autenticado', () => {
    currentUser.set({ id: '1', name: 'Kevin' });
    crearComponente();

    expect(fixture.nativeElement.querySelector('.profile-link').textContent)
      .toContain('Kevin');
    expect(fixture.nativeElement.querySelector('.logout-btn').textContent)
      .toContain('Salir');
    expect(fixture.nativeElement.querySelector('a[routerLink="/favoritos"]'))
      .toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[routerLink="/carrito"]'))
      .toBeTruthy();
    expect(fixture.nativeElement.querySelector('.login-nav-btn'))
      .toBeNull();
  });

  it('deberia usar el nombre alternativo del usuario', () => {
    currentUser.set({ id: '2', nombre: 'Daniela' });
    crearComponente();

    expect(fixture.nativeElement.querySelector('.user-greeting').textContent)
      .toContain('Daniela');
  });

  it('deberia mostrar Mi cuenta cuando el usuario no tiene nombre', () => {
    currentUser.set({ id: '3' });
    crearComponente();

    expect(fixture.nativeElement.querySelector('.user-greeting').textContent)
      .toContain('Mi cuenta');
  });

  it('deberia mostrar el enlace de administracion para el rol admin', () => {
    getUserRole.mockReturnValue('admin');
    crearComponente();

    expect(fixture.nativeElement.querySelector('.admin-link'))
      .toBeTruthy();
    expect(fixture.nativeElement.querySelector('.admin-link').textContent)
      .toContain('Admin');
  });

  it('no deberia mostrar el enlace de administracion para otros roles', () => {
    getUserRole.mockReturnValue('user');
    crearComponente();

    expect(fixture.nativeElement.querySelector('.admin-link'))
      .toBeNull();
  });

  it('deberia abrir el menu movil desde el boton', () => {
    crearComponente();

    fixture.nativeElement.querySelector('.hamburger-toggle').click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('.nav-links').classList)
      .toContain('mobile-open');
    expect(fixture.nativeElement.querySelector('.hamburger-toggle')
      .getAttribute('aria-expanded')).toBe('true');
  });

  it('deberia cerrar el menu movil al pulsar nuevamente el boton', () => {
    crearComponente();

    const button = fixture.nativeElement.querySelector('.hamburger-toggle');
    button.click();
    fixture.detectChanges();
    button.click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(false);
    expect(fixture.nativeElement.querySelector('.nav-links').classList)
      .not.toContain('mobile-open');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('deberia cerrar el menu al seleccionar un enlace de navegacion', () => {
    crearComponente();
    component.isMobileMenuOpen.set(true);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.nav-item').click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(false);
  });

  it('deberia cerrar el menu al seleccionar iniciar sesion', () => {
    crearComponente();
    component.isMobileMenuOpen.set(true);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.login-nav-btn').click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(false);
  });

  it('deberia cerrar el menu al seleccionar el perfil', () => {
    currentUser.set({ id: '1', name: 'Kevin' });
    crearComponente();
    component.isMobileMenuOpen.set(true);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.profile-link').click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(false);
  });

  it('deberia detectar el desplazamiento cuando supera 20 pixeles', () => {
    crearComponente();

    const scrollYOriginal = window.scrollY;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 100
    });

    component.onWindowScroll();
    fixture.detectChanges();

    expect(component.isScrolled()).toBe(true);
    expect(fixture.nativeElement.querySelector('.navbar-wrapper').classList)
      .toContain('scrolled');

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: scrollYOriginal
    });
  });

  it('deberia mantener el estado sin scroll cuando la posicion es 20', () => {
    crearComponente();

    const scrollYOriginal = window.scrollY;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 20
    });

    component.onWindowScroll();

    expect(component.isScrolled()).toBe(false);

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: scrollYOriginal
    });
  });

  it('deberia desactivar el estado de scroll al regresar arriba', () => {
    crearComponente();
    component.isScrolled.set(true);

    const scrollYOriginal = window.scrollY;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 0
    });

    component.onWindowScroll();
    fixture.detectChanges();

    expect(component.isScrolled()).toBe(false);
    expect(fixture.nativeElement.querySelector('.navbar-wrapper').classList)
      .not.toContain('scrolled');

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: scrollYOriginal
    });
  });

  it('deberia cerrar sesion, cerrar el menu y navegar al login', () => {
    currentUser.set({ id: '1', name: 'Kevin' });
    crearComponente();
    component.isMobileMenuOpen.set(true);

    fixture.nativeElement.querySelector('.logout-btn').click();

    expect(logout).toHaveBeenCalledTimes(1);
    expect(component.isMobileMenuOpen()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('deberia cerrar sesion aunque el menu movil ya este cerrado', () => {
    crearComponente();

    component.handleLogout();

    expect(logout).toHaveBeenCalledTimes(1);
    expect(component.isMobileMenuOpen()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
