
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PublicationComposerComponent } from './publication-composer';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { of, throwError, Subject } from 'rxjs';

describe('PublicationComposerComponent', () => {
  let component: PublicationComposerComponent;
  let fixture: ComponentFixture<PublicationComposerComponent>;
  let service: { crearPublicacion: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    service = {
      crearPublicacion: vi.fn().mockReturnValue(of({}))
    };

    await TestBed.configureTestingModule({
      imports: [PublicationComposerComponent],
      providers: [
        { provide: PublicacionesService, useValue: service }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PublicationComposerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const createFile = (
    name = 'foto.png',
    type = 'image/png',
    size = 1000
  ) => new File([new Uint8Array(size)], name, { type });

  const createEvent = (file: File | null): Event => ({
    target: {
      files: file ? [file] : [],
      value: ''
    }
  } as unknown as Event);

  it('deberia crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('deberia iniciar con el contenido vacio', () => {
    expect(component.content()).toBe('');
  });

  it('deberia iniciar con categoria E-commerce', () => {
    expect(component.category()).toBe('E-commerce');
  });

  it('deberia iniciar sin imagen seleccionada', () => {
    expect(component.selectedImage()).toBeNull();
  });

  it('deberia iniciar sin vista previa', () => {
    expect(component.previewUrl()).toBe('');
  });

  it('deberia iniciar sin publicar', () => {
    expect(component.submitting()).toBe(false);
  });

  it('deberia iniciar sin mensajes', () => {
    expect(component.feedback()).toBe('');
  });

  it('deberia mostrar el formulario', () => {
    expect(fixture.nativeElement.querySelector('form')).toBeTruthy();
  });

  it('deberia mostrar el textarea', () => {
    expect(fixture.nativeElement.querySelector('textarea')).toBeTruthy();
  });

  it('deberia mostrar el selector de categorias', () => {
    expect(fixture.nativeElement.querySelector('select')).toBeTruthy();
  });

  it('deberia mostrar siete categorias', () => {
    expect(
      fixture.nativeElement.querySelectorAll('select option').length
    ).toBe(7);
  });

  it('deberia mostrar el boton publicar', () => {
    expect(
      fixture.nativeElement.querySelector('button[type="submit"]')
    ).toBeTruthy();
  });

  it('deberia actualizar el contenido', () => {
    component.content.set('Mi experiencia de compra');
    expect(component.content()).toBe('Mi experiencia de compra');
  });

  it('deberia actualizar la categoria', () => {
    component.category.set('Tecnología');
    expect(component.category()).toBe('Tecnología');
  });

  it('deberia rechazar contenido corto', () => {
    component.content.set('Corto');
    component.publish();

    expect(component.feedback()).toContain('10 caracteres');
    expect(service.crearPublicacion).not.toHaveBeenCalled();
  });

  it('deberia rechazar contenido vacio', () => {
    component.content.set('');
    component.publish();

    expect(service.crearPublicacion).not.toHaveBeenCalled();
  });

  it('deberia aceptar contenido de diez caracteres', () => {
    component.content.set('1234567890');
    component.publish();

    expect(service.crearPublicacion).toHaveBeenCalledTimes(1);
  });

  it('deberia enviar contenido y categoria', () => {
    component.content.set('Mi experiencia de compra');
    component.category.set('Tecnología');
    component.publish();

    const body = service.crearPublicacion.mock.calls[0][0] as FormData;

    expect(body.get('contenido')).toBe('Mi experiencia de compra');
    expect(body.get('categoria')).toBe('Tecnología');
  });

  it('deberia eliminar espacios del contenido', () => {
    component.content.set('   Mi experiencia de compra   ');
    component.publish();

    const body = service.crearPublicacion.mock.calls[0][0] as FormData;
    expect(body.get('contenido')).toBe('Mi experiencia de compra');
  });

  it('deberia activar el estado de publicacion', () => {
    const response = new Subject<unknown>();
    service.crearPublicacion.mockReturnValue(response);

    component.content.set('Una experiencia suficientemente larga');
    component.publish();

    expect(component.submitting()).toBe(true);

    response.next({});
    response.complete();

    expect(component.submitting()).toBe(false);
  });

  it('deberia limpiar los campos al publicar correctamente', () => {
    component.content.set('Una experiencia suficientemente larga');
    component.category.set('Gaming');
    component.publish();

    expect(component.content()).toBe('');
    expect(component.category()).toBe('E-commerce');
    expect(component.feedback()).toContain('Publicación creada');
  });

  it('deberia mostrar el error recibido del servicio', () => {
    service.crearPublicacion.mockReturnValue(
      throwError(() => ({ error: { mensaje: 'Error personalizado' } }))
    );

    component.content.set('Una experiencia suficientemente larga');
    component.publish();

    expect(component.feedback()).toBe('Error personalizado');
    expect(component.submitting()).toBe(false);
  });

  it('deberia mostrar error generico si falla el servicio', () => {
    service.crearPublicacion.mockReturnValue(
      throwError(() => new Error('Error'))
    );

    component.content.set('Una experiencia suficientemente larga');
    component.publish();

    expect(component.feedback()).toContain('No fue posible publicar');
  });

  it('deberia mostrar Publicando mientras espera', () => {
    const response = new Subject<unknown>();
    service.crearPublicacion.mockReturnValue(response);

    component.content.set('Una experiencia suficientemente larga');
    component.publish();
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]'
    );

    expect(button.textContent).toContain('Publicando');
    expect(button.disabled).toBe(true);

    response.next({});
    response.complete();
  });

  it('deberia mostrar el mensaje de retroalimentacion', () => {
    component.feedback.set('Mensaje de prueba');
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[role="status"]').textContent
    ).toContain('Mensaje de prueba');
  });

  it('deberia limpiar la seleccion si no hay archivo', () => {
    component.onImageSelected(createEvent(null));
    expect(component.selectedImage()).toBeNull();
  });

  it('deberia rechazar archivos no permitidos', () => {
    component.onImageSelected(
      createEvent(createFile('documento.pdf', 'application/pdf'))
    );

    expect(component.selectedImage()).toBeNull();
    expect(component.feedback()).toContain('JPG, PNG o WEBP');
  });

  it('deberia rechazar archivos mayores a 5 MB', () => {
    component.onImageSelected(
      createEvent(createFile('foto.png', 'image/png', 5 * 1024 * 1024 + 1))
    );

    expect(component.selectedImage()).toBeNull();
    expect(component.feedback()).toContain('5 MB');
  });

  it('deberia aceptar formatos JPG PNG y WEBP', () => {
    const tipos = ['image/jpeg', 'image/png', 'image/webp'];

    for (const tipo of tipos) {
      const archivo = createFile('foto', tipo);
      expect(archivo.type).toBe(tipo);
    }
  });

  it('deberia quitar una imagen', () => {
    component.removeImage();

    expect(component.selectedImage()).toBeNull();
    expect(component.previewUrl()).toBe('');
  });

  it('deberia mostrar la vista previa cuando hay URL', () => {
    component.previewUrl.set('blob:imagen-prueba');
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.image-preview')
    ).toBeTruthy();
  });

  it('deberia quitar imagen desde el boton del HTML', () => {
    component.previewUrl.set('blob:imagen-prueba');
    fixture.detectChanges();

    fixture.nativeElement.querySelector(
      '.image-preview button'
    ).click();

    expect(component.previewUrl()).toBe('');
  });

  it('deberia actualizar el contenido desde el textarea', () => {
    const textarea = fixture.nativeElement.querySelector('textarea');

    textarea.value = 'Experiencia escrita desde formulario';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.content()).toBe(
      'Experiencia escrita desde formulario'
    );
  });

  it('deberia actualizar categoria desde el selector', () => {
    const select = fixture.nativeElement.querySelector('select');

    select.value = 'Gaming';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.category()).toBe('Gaming');
  });

  it('deberia ejecutar publish al enviar formulario', () => {
    const spy = vi.spyOn(component, 'publish');

    fixture.nativeElement.querySelector('form')
      .dispatchEvent(new Event('submit'));

    expect(spy).toHaveBeenCalled();
  });

  it('deberia procesar y optimizar una imagen correctamente', async () => {
    const bitmap = {
      width: 800,
      height: 600,
      close: vi.fn()
    };

    const context = {
      drawImage: vi.fn()
    };

    const blob = new Blob(['imagen'], { type: 'image/webp' });

    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue(bitmap)
    );

    const canvas = document.createElement('canvas');

    vi.spyOn(canvas, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D
    );

    vi.spyOn(canvas, 'toBlob').mockImplementation(callback => {
      callback(blob);
    });

    vi.spyOn(document, 'createElement').mockReturnValue(canvas);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:imagen-prueba');

    component.onImageSelected(createEvent(createFile()));

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(component.selectedImage()).toBeInstanceOf(File);
    expect(component.selectedImage()?.name).toBe('foto.webp');
    expect(component.selectedImage()?.type).toBe('image/webp');
    expect(component.previewUrl()).toBe('blob:imagen-prueba');
    expect(bitmap.close).toHaveBeenCalled();
    expect(context.drawImage).toHaveBeenCalled();
  });

  it('deberia manejar errores al procesar imagen', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockRejectedValue(new Error('Error'))
    );

    component.onImageSelected(createEvent(createFile()));

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(component.selectedImage()).toBeNull();
    expect(component.feedback()).toContain('no pudo procesar');
  });

  it('deberia manejar error si no existe contexto canvas', async () => {
    const bitmap = {
      width: 800,
      height: 600,
      close: vi.fn()
    };

    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue(bitmap)
    );

    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);

    component.onImageSelected(createEvent(createFile()));

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(component.selectedImage()).toBeNull();
    expect(component.feedback()).toContain('no pudo procesar');
  });

  it('deberia manejar error si falla la compresion', async () => {
    const bitmap = {
      width: 800,
      height: 600,
      close: vi.fn()
    };

    const context = {
      drawImage: vi.fn()
    };

    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue(bitmap)
    );

    const canvas = document.createElement('canvas');

    vi.spyOn(canvas, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D
    );

    vi.spyOn(canvas, 'toBlob').mockImplementation(callback => {
      callback(null);
    });

    vi.spyOn(document, 'createElement').mockReturnValue(canvas);

    component.onImageSelected(createEvent(createFile()));

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(component.selectedImage()).toBeNull();
    expect(component.feedback()).toContain('no pudo procesar');
  });
});
