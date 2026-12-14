
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { FavoritosComponent } from './favoritos';
import { FavoritosService } from '../../core/services/favoritos.service';

describe('FavoritosComponent', () => {
  let component: FavoritosComponent;
  let fixture: ComponentFixture<FavoritosComponent>;
  let element: HTMLElement;

  const publicacion = {
    id: '1',
    titulo: 'Diseño',
    descripcion: 'Prueba de publicacion favorita',
    imagenUrl: '',
    categoria: 'General',
    autor: {
      id: '1',
      nombre: 'Ana',
      avatarUrl: '',
      username: 'ana'
    },
    likesCount: 2,
    fechaCreacion: ''
  };

  const favoritosMock = {
    cargarFavoritos: vi.fn(),
    toggleFavorito: vi.fn(),
    favoritos: signal<any[]>([publicacion])
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    favoritosMock.favoritos.set([publicacion]);

    favoritosMock.toggleFavorito.mockReturnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [FavoritosComponent],
      providers: [
        provideRouter([]),
        {
          provide: FavoritosService,
          useValue: favoritosMock
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FavoritosComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;

    fixture.detectChanges();
  });

  it('deberia crear el componente favoritos', () => {
    expect(component).toBeTruthy();
    expect(element.querySelector('.favorites-page')).toBeTruthy();
  });

  it('deberia cargar los favoritos al iniciar', () => {
    expect(favoritosMock.cargarFavoritos).toHaveBeenCalledTimes(1);
  });

  it('deberia mostrar el encabezado de favoritos', () => {
    expect(element.querySelector('h1')?.textContent)
      .toContain('favoritos');

    expect(element.querySelector('.eyebrow')?.textContent)
      .toContain('Tu biblioteca');
  });

  it('deberia mostrar el enlace para descubrir publicaciones', () => {
    const enlace = element.querySelector(
      '.page-heading a'
    ) as HTMLAnchorElement;

    expect(enlace).toBeTruthy();
    expect(enlace.textContent).toContain('Descubrir más');
    expect(enlace.getAttribute('routerLink')).toBe('/explorar');
  });

  it('deberia mostrar las publicaciones favoritas', () => {
    expect(element.querySelector('.favorites-grid')).toBeTruthy();
    expect(element.querySelectorAll('.favorite-card').length).toBe(1);
  });

  it('deberia mostrar el titulo de la publicacion', () => {
    expect(element.querySelector('.favorite-card h2')?.textContent)
      .toContain('Diseño');
  });

  it('deberia mostrar la descripcion de la publicacion', () => {
    expect(element.querySelector('.favorite-card p')?.textContent)
      .toContain('Prueba de publicacion favorita');
  });

  it('deberia mostrar la categoria de la publicacion', () => {
    expect(element.querySelector('.favorite-card .eyebrow')?.textContent)
      .toContain('General');
  });

  it('deberia mostrar el nombre del autor', () => {
    expect(element.querySelector('.favorite-meta span')?.textContent)
      .toContain('Ana');
  });

  it('deberia mostrar el titulo alternativo cuando no existe titulo', () => {
    expect(component.title({
      ...publicacion,
      titulo: ''
    } as any)).toBe('Publicación KEFEX');
  });

  it('deberia devolver el titulo original cuando existe', () => {
    expect(component.title(publicacion as any)).toBe('Diseño');
  });

  it('deberia mostrar Comunidad cuando no existe categoria', () => {
    favoritosMock.favoritos.set([
      {
        ...publicacion,
        categoria: ''
      }
    ]);

    fixture.detectChanges();

    expect(element.querySelector('.favorite-card .eyebrow')?.textContent)
      .toContain('Comunidad');
  });

  it('deberia mostrar el autor alternativo cuando no existe nombre', () => {
    favoritosMock.favoritos.set([
      {
        ...publicacion,
        autor: {
          id: '2',
          nombre: '',
          avatarUrl: '',
          username: 'usuario'
        }
      }
    ]);

    fixture.detectChanges();

    expect(element.querySelector('.favorite-meta span')?.textContent)
      .toContain('Comunidad KEFEX');
  });

  it('deberia solicitar la eliminacion de un favorito', () => {
    component.remove(publicacion as any);

    expect(favoritosMock.toggleFavorito)
      .toHaveBeenCalledWith(publicacion);
  });

  it('deberia quitar un favorito desde el boton del HTML', () => {
    const boton = element.querySelector(
      '.favorite-card button'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();
    expect(boton.textContent).toContain('Quitar');

    boton.click();

    expect(favoritosMock.toggleFavorito)
      .toHaveBeenCalledWith(publicacion);
  });

  it('deberia mostrar un error al eliminar un favorito', () => {
    favoritosMock.toggleFavorito.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.remove(publicacion as any);
    fixture.detectChanges();

    expect(component.message())
      .toBe('No fue posible actualizar los favoritos en el servidor.');

    expect(element.querySelector('[role="status"]')?.textContent)
      .toContain('No fue posible actualizar los favoritos');
  });

  it('deberia mostrar el estado vacio cuando no hay favoritos', () => {
    favoritosMock.favoritos.set([]);

    fixture.detectChanges();

    expect(element.querySelector('.empty-state')).toBeTruthy();
    expect(element.querySelector('.favorites-grid')).toBeNull();
    expect(element.textContent).toContain('Aún no tienes favoritos');
  });

  it('deberia mostrar el mensaje explicativo del estado vacio', () => {
    favoritosMock.favoritos.set([]);

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('Guarda publicaciones interesantes desde el feed');
  });

  it('deberia mostrar el enlace para ir a explorar cuando no hay favoritos', () => {
    favoritosMock.favoritos.set([]);

    fixture.detectChanges();

    const enlace = element.querySelector(
      '.empty-state a'
    ) as HTMLAnchorElement;

    expect(enlace).toBeTruthy();
    expect(enlace.textContent).toContain('Ir a explorar');
    expect(enlace.getAttribute('routerLink')).toBe('/explorar');
  });

  it('deberia ocultar el estado vacio cuando existen favoritos', () => {
    favoritosMock.favoritos.set([publicacion]);

    fixture.detectChanges();

    expect(element.querySelector('.empty-state')).toBeNull();
    expect(element.querySelector('.favorites-grid')).toBeTruthy();
  });

  it('deberia actualizar la vista cuando cambia la lista de favoritos', () => {
    favoritosMock.favoritos.set([
      publicacion,
      {
        ...publicacion,
        id: '2',
        titulo: 'Segunda publicacion'
      }
    ]);

    fixture.detectChanges();

    expect(element.querySelectorAll('.favorite-card').length).toBe(2);
    expect(element.textContent).toContain('Segunda publicacion');
  });
});
