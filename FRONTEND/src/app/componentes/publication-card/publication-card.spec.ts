
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PublicationCardComponent } from './publication-card';
import { PublicacionViewModel } from '../../core/models/publicacion.model';

describe('PublicationCardComponent', () => {
  let component: PublicationCardComponent;
  let fixture: ComponentFixture<PublicationCardComponent>;

  const publicacion: PublicacionViewModel = {
    id: '1',
    titulo: 'Proyecto KEFEX',
    descripcion: 'Publicacion de prueba',
    imagenUrl: 'https://example.com/publicacion.jpg',
    categoria: 'Diseño',
    autor: {
      id: '1',
      nombre: 'Andres',
      avatarUrl: 'https://example.com/avatar.jpg',
      username: 'andres'
    },
    likesCount: 15,
    fechaCreacion: '2026-12-01'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicationCardComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(
      PublicationCardComponent
    );

    component = fixture.componentInstance;

    fixture.componentRef.setInput(
      'publication',
      publicacion
    );

    fixture.detectChanges();
  });

  // PRUEBA 1: Creación
  it('deberia crear la tarjeta de publicacion', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Recibir datos
  it('deberia recibir la publicacion mediante input', () => {
    expect(component.publication()).toEqual(publicacion);
  });

  // PRUEBA 3: Mostrar título
  it('deberia mostrar el titulo de la publicacion', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('h3')?.textContent)
      .toBe('Proyecto KEFEX');
  });

  // PRUEBA 4: Mostrar descripción
  it('deberia mostrar la descripcion', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.content p')?.textContent)
      .toBe('Publicacion de prueba');
  });

  // PRUEBA 5: Mostrar autor
  it('deberia mostrar el nombre y usuario del autor', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Andres');
    expect(html.textContent).toContain('@andres');
  });

  // PRUEBA 6: Mostrar categoría
  it('deberia mostrar la categoria de la publicacion', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.category')?.textContent)
      .toBe('Diseño');
  });

  // PRUEBA 7: Mostrar valoraciones
  it('deberia mostrar la cantidad de valoraciones', () => {
    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.card-footer')?.textContent)
      .toContain('15 valoraciones');
  });

  // PRUEBA 8: Mostrar imagen
  it('deberia mostrar la imagen de la publicacion', () => {
    const html = fixture.nativeElement as HTMLElement;

    const imagen = html.querySelector('.media img');

    expect(imagen?.getAttribute('src'))
      .toBe(publicacion.imagenUrl);
  });

  // PRUEBA 9: Publicación sin imagen
  it('no deberia renderizar imagen si no existe', () => {
    fixture.componentRef.setInput('publication', {
      ...publicacion,
      imagenUrl: ''
    });

    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.querySelector('.media')).toBeNull();
  });

  // PRUEBA 10: Avatar predeterminado
  it('deberia mostrar un avatar predeterminado', () => {
    fixture.componentRef.setInput('publication', {
      ...publicacion,
      autor: {
        ...publicacion.autor,
        avatarUrl: ''
      }
    });

    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(
      html.querySelector('.author img')?.getAttribute('src')
    ).toBe('assets/Kefex-ph.png');
  });

  // PRUEBA 11: Usuario sin username
  it('deberia mostrar Comunidad KEFEX si falta el username', () => {
    fixture.componentRef.setInput('publication', {
      ...publicacion,
      autor: {
        ...publicacion.autor,
        username: ''
      }
    });

    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;

    expect(html.textContent).toContain('Comunidad KEFEX');
  });

  // PRUEBA 12: Texto alternativo del avatar
  it('deberia mostrar el texto alternativo del avatar del autor', () => {
    const html = fixture.nativeElement as HTMLElement;
    const imagen = html.querySelector('.author img');

    expect(imagen?.getAttribute('alt')).toBe('Avatar de Andres');
  });
});
