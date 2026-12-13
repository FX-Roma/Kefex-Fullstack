import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { DesignersComponent } from './designers';
import { environment } from '../../enviroments/enviroment';

describe('DesignersComponent', () => {
  let component: DesignersComponent;
  let fixture: ComponentFixture<DesignersComponent>;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/usuarios`;

  const usuarios = [
    {
      id: '1',
      name: 'Andres',
      email: 'andres@correo.com',
      rol: 'admin',
      estado: 'activo',
      biografia: 'Disenador web',
      avatar: ''
    },
    {
      id: '2',
      name: 'Ana',
      email: 'ana@correo.com',
      rol: 'user',
      estado: 'activo',
      biografia: 'Disenadora grafica',
      avatar: ''
    }
  ];

  function responderUsuarios() {
    fixture.detectChanges();

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('GET');

    req.flush({ usuarios });

    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DesignersComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(DesignersComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente designers', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado inicial
  it('deberia iniciar con el directorio vacio', () => {
    expect(component.designers()).toEqual([]);
    expect(component.errorMessage()).toBe('');
  });

  // PRUEBA 3: Obtener disenadores
  it('deberia consultar los usuarios mediante GET', () => {
    responderUsuarios();

    expect(component.designers()).toEqual(usuarios);
    expect(component.designers().length).toBe(2);
  });

  // PRUEBA 4: Directorio vacio
  it('deberia aceptar una respuesta sin usuarios', () => {
    fixture.detectChanges();

    httpMock.expectOne(API)
      .flush({ usuarios: [] });

    expect(component.designers()).toEqual([]);
  });

  // PRUEBA 5: Respuesta sin propiedad usuarios
  it('deberia retornar un arreglo vacio si faltan usuarios', () => {
    fixture.detectChanges();

    httpMock.expectOne(API).flush({});

    expect(component.designers()).toEqual([]);
  });

  // PRUEBA 6: Error de permisos
  it('deberia mostrar un error si no hay permisos', () => {
    fixture.detectChanges();

    httpMock.expectOne(API)
      .flush(null, {
        status: 403,
        statusText: 'Forbidden'
      });

    expect(component.errorMessage()).toBe(
      'El directorio de usuarios requiere una sesión de administrador.'
    );

    expect(component.designers()).toEqual([]);
  });

  // PRUEBA 7: Error del servidor
  it('deberia manejar un error HTTP 500', () => {
    fixture.detectChanges();

    httpMock.expectOne(API)
      .flush(null, {
        status: 500,
        statusText: 'Server Error'
      });

    expect(component.errorMessage()).not.toBe('');
  });

  // PRUEBA 8: Renderizar tarjetas
  it('deberia renderizar una tarjeta por cada disenador', () => {
    responderUsuarios();

    const html = fixture.nativeElement as HTMLElement;

    const tarjetas = html.querySelectorAll('.designer-card');

    expect(tarjetas.length).toBe(2);
  });

  // PRUEBA 9: Renderizar nombres
  it('deberia mostrar los nombres de los disenadores', () => {
    responderUsuarios();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Andres');
    expect(html.textContent).toContain('Ana');
  });

  // PRUEBA 10: Renderizar informacion
  it('deberia mostrar los correos y biografias', () => {
    responderUsuarios();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('andres@correo.com');
    expect(html.textContent).toContain('Disenador web');
    expect(html.textContent).toContain('Disenadora grafica');
  });

  // PRUEBA 11: Avatar predeterminado
  it('deberia mostrar un avatar predeterminado', () => {
    responderUsuarios();

    const html = fixture.nativeElement as HTMLElement;

    const imagen = html.querySelector('.designer-avatar');

    expect(imagen?.getAttribute('src'))
      .toBe('assets/Kefex-ph.png');
  });

  // PRUEBA 12: Botones de perfil
  it('deberia renderizar los botones para ver perfiles', () => {
    responderUsuarios();

    const html = fixture.nativeElement as HTMLElement;

    const botones = html.querySelectorAll('.btn-follow');

    expect(botones.length).toBe(2);
    expect(botones[0].textContent).toContain('Ver perfil');
  });
});