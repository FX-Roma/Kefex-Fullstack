import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthService } from '../../core/services/auth.service';
import { ForoComponent } from './foro';
import { ForoService } from '../../core/services/foro.service';

describe('ForoComponent', () => {
  let component: ForoComponent;

  const hilo = {
    id: '1',
    titulo: 'Hola',
    contenido: 'Prueba',
    categoria: 'General',
    autorNombre: 'Ana',
    autorAvatar: '',
    votosCount: 0,
    comentariosCount: 0,
    fechaCreacion: ''
  };

  const comentario = {
    id: 'c1',
    autorNombre: 'Ana',
    autorAvatar: '',
    contenido: 'Hola',
    fecha: ''
  };

  const foroMock = {
    obtenerHilos: vi.fn(),
    obtenerComentarios: vi.fn(),
    agregarComentario: vi.fn(),
    crearHilo: vi.fn()
  };

  const authMock = {
    isAuthenticated: vi.fn(),
    currentUser: signal({ name: 'Ana' })
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    authMock.isAuthenticated.mockReturnValue(true);

    foroMock.obtenerHilos
      .mockReturnValue(of([hilo]));

    foroMock.obtenerComentarios
      .mockReturnValue(of([comentario]));

    foroMock.agregarComentario
      .mockReturnValue(of(comentario));

    foroMock.crearHilo
      .mockReturnValue(of(hilo));

    await TestBed.configureTestingModule({
      imports: [ForoComponent],
      providers: [
        { provide: ForoService, useValue: foroMock },
        { provide: AuthService, useValue: authMock }
      ]
    }).overrideComponent(ForoComponent, {
      set: {
        template: ''
      }
    }).compileComponents();

    component = TestBed.createComponent(
      ForoComponent
    ).componentInstance;

    component.ngOnInit();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente foro', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Carga de hilos
  it('deberia cargar los hilos del foro', () => {
    expect(component.hilos()).toEqual([hilo]);
    expect(component.loading()).toBe(false);
  });

  // PRUEBA 3: Usuario sin sesion
  it('deberia bloquear comentarios sin autenticacion', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    component.submitComment(hilo);

    expect(foroMock.agregarComentario)
      .not.toHaveBeenCalled();

    expect(component.errorMessage())
      .toContain('Inicia sesión');
  });

  // PRUEBA 4: Abrir y cerrar comentarios
  it('deberia cargar y cerrar los comentarios', () => {
    component.toggleComments(hilo);

    expect(component.commentsByThread()['1'])
  .toEqual([comentario]);

    component.toggleComments(hilo);

    expect(component.activeThread()).toBeNull();
  });

  // PRUEBA 5: Publicar comentario
  it('deberia publicar un comentario correctamente', () => {
    component.commentDraft = ' Hola ';

    component.submitComment(hilo);

    expect(foroMock.agregarComentario)
      .toHaveBeenCalledWith('1', 'Hola');

    expect(component.hilos()[0].comentariosCount)
      .toBe(1);

    expect(component.commentDraft).toBe('');
  });

  // PRUEBA 6: Hilo vacio
  it('no deberia crear un hilo sin contenido', () => {
    component.crearNuevoHilo();

    expect(foroMock.crearHilo)
      .not.toHaveBeenCalled();
  });

  // PRUEBA 7: Crear hilo
  it('deberia crear un nuevo hilo', () => {
    component.abrirModal();

    component.nuevoTitulo = 'Hola';
    component.nuevoContenido = 'Prueba';

    component.crearNuevoHilo();

    expect(component.hilos().length).toBe(2);

    expect(component.modalCrearAbierto())
      .toBe(false);
  });

  // PRUEBA 8: Error de carga
  it('deberia manejar errores al cargar hilos', () => {
    foroMock.obtenerHilos.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.cargarHilos();

    expect(component.errorMessage()).not.toBe('');
    expect(component.loading()).toBe(false);
  });
});