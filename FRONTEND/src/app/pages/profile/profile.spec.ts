
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfileComponent } from './profile';
import { environment } from '../../enviroments/enviroment';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/usuario/profile`;

  const usuario = {
    id: '1',
    name: 'Ana',
    email: 'ana@correo.com',
    rol: 'user' as const,
    biografia: 'Diseño'
  };

  const authMock = {
    currentUser: signal<any>(usuario),
    logout: vi.fn(),
    changePassword: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    authMock.currentUser.set(usuario);

    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authMock
        }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;

    httpMock.expectOne(API).flush({
      user: usuario
    });

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // 1. Crear componente
  it('deberia crear el componente y mostrar el perfil', () => {
    expect(component).toBeTruthy();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.profile-page')).toBeTruthy();
    expect(html.querySelector('h1')?.textContent).toContain('Ana');
    expect(html.textContent).toContain('ana@correo.com');
  });

  // 2. Cargar perfil
  it('deberia cargar la informacion del perfil', () => {
    expect(component.profileUser()?.name).toBe('Ana');
    expect(component.editBio).toBe('Diseño');
  });

  // 3. Cambiar pestaña
  it('deberia cambiar a la pestana configuracion', () => {
    component.cambiarPestana('configuracion');
    fixture.detectChanges();

    expect(component.pestanaActiva()).toBe('configuracion');

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.account-form')).toBeTruthy();
    expect(html.textContent).toContain('Seguridad de la cuenta');
  });

  // 4. Volver a publicaciones
  it('deberia volver a la pestana publicaciones', () => {
    component.cambiarPestana('configuracion');
    fixture.detectChanges();

    component.cambiarPestana('publicaciones');
    fixture.detectChanges();

    expect(component.pestanaActiva()).toBe('publicaciones');

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Tu historia empieza aquí');
  });

  // 5. Nombre vacío
  it('deberia mostrar error si no hay nombre', () => {
    component.cambiarPestana('configuracion');
    component.editName = ' ';
    component.saveProfile();
    fixture.detectChanges();

    expect(component.profileError()).toContain('vacío');
    expect(component.saving()).toBe(false);

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.profile-warning')).toBeTruthy();
    httpMock.expectNone(API);
  });

  // 6. Biografía demasiado larga
  it('deberia rechazar una biografia superior a 280 caracteres', () => {
    component.editBio = 'a'.repeat(281);
    component.saveProfile();
    fixture.detectChanges();

    expect(component.profileError()).toContain('280');
    expect(component.saving()).toBe(false);

    httpMock.expectNone(API);
  });

  // 7. Guardar perfil
  it('deberia actualizar el perfil mediante PUT', () => {
    component.cambiarPestana('configuracion');
    component.editName = ' Ana Maria ';

    component.saveProfile();

    expect(component.saving()).toBe(true);

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      name: 'Ana Maria',
      biografia: 'Diseño'
    });

    req.flush({
      user: {
        ...usuario,
        name: 'Ana Maria'
      },
      message: 'Guardado'
    });

    fixture.detectChanges();

    expect(component.profileUser()?.name).toBe('Ana Maria');
    expect(component.profileNotice()).toBe('Guardado');
    expect(component.saving()).toBe(false);

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.profile-success')).toBeTruthy();
    expect(html.textContent).toContain('Guardado');
  });

  // 8. Error al guardar perfil
  it('deberia manejar un error al actualizar el perfil', () => {
    component.cambiarPestana('configuracion');
    component.saveProfile();

    httpMock.expectOne(API).flush(
      { error: 'Error de prueba' },
      { status: 400, statusText: 'Bad Request' }
    );

    fixture.detectChanges();

    expect(component.profileError()).toBe('Error de prueba');
    expect(component.saving()).toBe(false);
  });

  // 9. Campos de contraseña vacíos
  it('deberia rechazar el cambio de contraseña si faltan campos', () => {
    component.cambiarPestana('configuracion');

    component.passwordActual = '';
    component.passwordNueva = '';
    component.confirmarPassword = '';

    component.cambiarPassword();
    fixture.detectChanges();

    expect(component.passwordError()).toBe(
      'Debes completar todos los campos.'
    );

    expect(component.changingPassword()).toBe(false);
    expect(authMock.changePassword).not.toHaveBeenCalled();
  });

  // 10. Contraseña corta
  it('deberia rechazar una contraseña menor a ocho caracteres', () => {
    component.passwordActual = 'Password123';
    component.passwordNueva = 'abc123';
    component.confirmarPassword = 'abc123';

    component.cambiarPassword();

    expect(component.passwordError()).toBe(
      'La nueva contraseña debe tener al menos 8 caracteres.'
    );

    expect(authMock.changePassword).not.toHaveBeenCalled();
  });

  // 11. Contraseñas diferentes
  it('deberia rechazar contraseñas que no coinciden', () => {
    component.passwordActual = 'Password123';
    component.passwordNueva = 'Password456';
    component.confirmarPassword = 'Password789';

    component.cambiarPassword();

    expect(component.passwordError()).toBe(
      'Las contraseñas nuevas no coinciden.'
    );

    expect(authMock.changePassword).not.toHaveBeenCalled();
  });

  // 12. Contraseña igual a la actual
  it('deberia rechazar una contraseña igual a la actual', () => {
    component.passwordActual = 'Password123';
    component.passwordNueva = 'Password123';
    component.confirmarPassword = 'Password123';

    component.cambiarPassword();

    expect(component.passwordError()).toBe(
      'La nueva contraseña debe ser diferente a la actual.'
    );

    expect(component.changingPassword()).toBe(false);
    expect(authMock.changePassword).not.toHaveBeenCalled();
  });

  // 13. Cambio de contraseña exitoso
  it('deberia cambiar la contraseña correctamente', () => {
    authMock.changePassword.mockReturnValue(
      of({ message: 'Contraseña actualizada correctamente.' })
    );

    component.cambiarPestana('configuracion');
    fixture.detectChanges();

    component.passwordActual = 'Password123';
    component.passwordNueva = 'Password456';
    component.confirmarPassword = 'Password456';

    component.cambiarPassword();
    fixture.detectChanges();

    expect(authMock.changePassword).toHaveBeenCalledWith(
      'Password123',
      'Password456'
    );

    expect(component.passwordNotice()).toBe(
      'Contraseña actualizada correctamente.'
    );

    expect(component.passwordActual).toBe('');
    expect(component.passwordNueva).toBe('');
    expect(component.confirmarPassword).toBe('');
    expect(component.changingPassword()).toBe(false);

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain(
      'Contraseña actualizada correctamente.'
    );
  });

  // 14. Error al cambiar contraseña
  it('deberia manejar un error al cambiar la contraseña', () => {
    authMock.changePassword.mockReturnValue(
      throwError(() => ({
        error: { message: 'Contraseña actual incorrecta' }
      }))
    );

    component.cambiarPestana('configuracion');
    fixture.detectChanges();

    component.passwordActual = 'Password123';
    component.passwordNueva = 'Password456';
    component.confirmarPassword = 'Password456';

    component.cambiarPassword();
    fixture.detectChanges();

    expect(component.passwordError()).toBe(
      'Contraseña actual incorrecta'
    );

    expect(component.changingPassword()).toBe(false);
  });

  // 15. Cerrar sesión
  it('deberia cerrar sesion y redirigir al login', () => {
    const router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.logout();

    expect(authMock.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  // 16. Usuario sin sesión
  it('deberia mostrar la vista de inicio de sesion si no hay usuario', () => {
    authMock.currentUser.set(null);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain(
      'Inicia sesión para ver tu perfil'
    );

    expect(html.querySelector('a[routerLink="/login"]')).toBeTruthy();
  });

  // 17. Datos alternativos y avatar predeterminado
  it('deberia mostrar los datos alternativos del usuario', () => {
    component.apiProfile.set(null);

    authMock.currentUser.set({
      id: '2',
      nombre: 'Carlos',
      username: 'carlos',
      rol: 'admin',
      avatar: '',
      biografia: ''
    });

    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    const avatar = html.querySelector('.profile-avatar') as HTMLImageElement;

    expect(html.textContent).toContain('Carlos');
    expect(html.textContent).toContain('carlos');
    expect(html.textContent).toContain('ADMINISTRADOR');

    expect(html.textContent).toContain(
      'Construye tu reputación compartiendo experiencias útiles con la comunidad.'
    );

    expect(avatar.getAttribute('src')).toContain('assets/Kefex-ph.png');
  });

  // 18. Rol predeterminado
  it('deberia mostrar el rol user cuando no hay rol definido', () => {
    component.apiProfile.set(null);

    authMock.currentUser.set({
      id: '3',
      name: 'Usuario',
      email: 'usuario@correo.com',
      rol: '',
      avatarUrl: '',
      biografia: ''
    });

    fixture.detectChanges();

    expect(component.profileUser()?.rol).toBe('user');
  });

  // 19. Error de contraseña visible
  it('deberia mostrar el mensaje de error de contraseña en la plantilla', () => {
    component.cambiarPestana('configuracion');
    component.passwordError.set('Error de contraseña');
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('[role="alert"]')?.textContent)
      .toContain('Error de contraseña');
  });

  // 20. Éxito de contraseña visible
  it('deberia mostrar el mensaje de éxito de contraseña en la plantilla', () => {
    component.cambiarPestana('configuracion');
    component.passwordNotice.set('Contraseña actualizada correctamente.');
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('[role="status"]')?.textContent)
      .toContain('Contraseña actualizada correctamente.');
  });

  // 21. Estado de guardado
  it('deberia mostrar el estado de guardado del perfil', () => {
    component.cambiarPestana('configuracion');
    component.saving.set(true);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    const boton = html.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;

    expect(boton.disabled).toBe(true);
    expect(boton.textContent).toContain('Guardando');
  });

  // 22. Estado de actualización de contraseña
  it('deberia mostrar el estado de actualizacion de contraseña', () => {
    component.cambiarPestana('configuracion');
    component.changingPassword.set(true);
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    const botones = Array.from(
      html.querySelectorAll('button[type="submit"]')
    ) as HTMLButtonElement[];

    expect(botones[1].disabled).toBe(true);
    expect(botones[1].textContent).toContain('Actualizando');
  });
});
