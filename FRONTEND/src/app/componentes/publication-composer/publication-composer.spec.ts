import { TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { PublicationComposerComponent } from './publication-composer';
import { PublicacionesService } from '../../core/services/publicaciones.service';

describe('PublicationComposerComponent', () => {
  let component: PublicationComposerComponent;

  const publicacionesMock = {
    crearPublicacion: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    publicacionesMock.crearPublicacion
      .mockReturnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [PublicationComposerComponent],
      providers: [
        {
          provide: PublicacionesService,
          useValue: publicacionesMock
        }
      ]
    }).overrideComponent(PublicationComposerComponent, {
      set: { template: '' }
    }).compileComponents();

    component = TestBed.createComponent(
      PublicationComposerComponent
    ).componentInstance;
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado inicial
  it('deberia iniciar con los campos vacios', () => {
    expect(component.content()).toBe('');
    expect(component.category()).toBe('E-commerce');
    expect(component.selectedImage()).toBeNull();
    expect(component.submitting()).toBe(false);
  });

  // PRUEBA 3: Contenido invalido
  it('deberia rechazar contenido inferior a 10 caracteres', () => {
    component.content.set('Hola');

    component.publish();

    expect(component.feedback())
      .toContain('al menos 10 caracteres');

    expect(publicacionesMock.crearPublicacion)
      .not.toHaveBeenCalled();
  });

  // PRUEBA 4: Crear publicacion
  it('deberia crear una publicacion correctamente', () => {
    component.content.set('Mi primera publicacion');
    component.category.set('Gaming');

    component.publish();

    expect(publicacionesMock.crearPublicacion)
      .toHaveBeenCalledTimes(1);

    const datos =
      publicacionesMock.crearPublicacion.mock.calls[0][0];

    expect(datos instanceof FormData).toBe(true);

    expect(datos.get('contenido'))
      .toBe('Mi primera publicacion');

    expect(datos.get('categoria')).toBe('Gaming');

    expect(component.feedback())
      .toContain('Publicación creada');
  });

  // PRUEBA 5: Limpiar formulario
  it('deberia limpiar el formulario despues de publicar', () => {
    component.content.set('Publicacion de prueba');
    component.category.set('Gaming');

    component.publish();

    expect(component.content()).toBe('');
    expect(component.category()).toBe('E-commerce');
    expect(component.selectedImage()).toBeNull();
    expect(component.submitting()).toBe(false);
  });

  // PRUEBA 6: Eliminar espacios
  it('deberia eliminar espacios al publicar', () => {
    component.content.set('   Publicacion de prueba   ');

    component.publish();

    const datos =
      publicacionesMock.crearPublicacion.mock.calls[0][0];

    expect(datos.get('contenido'))
      .toBe('Publicacion de prueba');
  });

  // PRUEBA 7: Publicar con imagen
  it('deberia incluir la imagen en el FormData', () => {
    const imagen = new File(
      ['imagen'],
      'publicacion.png',
      { type: 'image/png' }
    );

    component.content.set('Publicacion con imagen');
    component.selectedImage.set(imagen);

    component.publish();

    const datos =
      publicacionesMock.crearPublicacion.mock.calls[0][0];

    expect(datos.get('imagen')).toBeInstanceOf(File);
    expect(datos.get('imagen').name).toBe('publicacion.png');
  });

  // PRUEBA 8: Estado de carga
  it('deberia controlar el estado de envio', () => {
    const respuesta = new Subject<any>();

    publicacionesMock.crearPublicacion
      .mockReturnValue(respuesta);

    component.content.set('Publicacion de prueba');

    component.publish();

    expect(component.submitting()).toBe(true);

    respuesta.next({});
    respuesta.complete();

    expect(component.submitting()).toBe(false);
  });

  // PRUEBA 9: Error del servidor
  it('deberia mostrar un error al publicar', () => {
    publicacionesMock.crearPublicacion.mockReturnValue(
      throwError(() => ({
        error: { mensaje: 'Error al publicar' }
      }))
    );

    component.content.set('Publicacion de prueba');

    component.publish();

    expect(component.feedback()).toBe('Error al publicar');
    expect(component.submitting()).toBe(false);

    expect(component.content())
      .toBe('Publicacion de prueba');
  });

  // PRUEBA 10: Formato de imagen invalido
  it('deberia rechazar archivos que no sean imagenes validas', () => {
    const archivo = new File(
      ['documento'],
      'documento.pdf',
      { type: 'application/pdf' }
    );

    const evento = {
      target: {
        files: [archivo],
        value: 'documento.pdf'
      }
    } as unknown as Event;

    component.onImageSelected(evento);

    expect(component.selectedImage()).toBeNull();

    expect(component.feedback())
      .toContain('Selecciona JPG, PNG o WEBP');
  });

  // PRUEBA 11: Imagen demasiado pesada
  it('deberia rechazar imagenes superiores a 5 MB', () => {
    const archivo = new File(
      [new Uint8Array(6 * 1024 * 1024)],
      'imagen.png',
      { type: 'image/png' }
    );

    const evento = {
      target: {
        files: [archivo],
        value: 'imagen.png'
      }
    } as unknown as Event;

    component.onImageSelected(evento);

    expect(component.selectedImage()).toBeNull();

    expect(component.feedback()).toContain('5 MB');
  });

  // PRUEBA 12: Eliminar imagen
  it('deberia eliminar la imagen seleccionada', () => {
    component.selectedImage.set(
      new File(['imagen'], 'imagen.png')
    );

    component.previewUrl.set('blob:imagen-prueba');

    component.removeImage();

    expect(component.selectedImage()).toBeNull();
    expect(component.previewUrl()).toBe('');
  });
});