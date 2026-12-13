import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { FavoritosComponent } from './favoritos';
import { FavoritosService } from '../../core/services/favoritos.service';

describe('FavoritosComponent', () => {
  let component: FavoritosComponent;

  const publicacion = {
    id: '1',
    titulo: 'Diseño',
    descripcion: 'Prueba',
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
    favoritos: signal([publicacion])
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    favoritosMock.favoritos.set([publicacion]);

    favoritosMock.toggleFavorito
      .mockReturnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [FavoritosComponent],
      providers: [
        {
          provide: FavoritosService,
          useValue: favoritosMock
        }
      ]
    }).overrideComponent(FavoritosComponent, {
      set: {
        template: ''
      }
    }).compileComponents();

    component = TestBed.createComponent(
      FavoritosComponent
    ).componentInstance;
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente favoritos', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Carga inicial
  it('deberia cargar los favoritos al iniciar', () => {
    expect(favoritosMock.cargarFavoritos)
      .toHaveBeenCalledTimes(1);
  });

  // PRUEBA 3: Titulo predeterminado
  it('deberia mostrar un titulo alternativo', () => {
    expect(component.title({
      ...publicacion,
      titulo: ''
    })).toBe('Publicación KEFEX');
  });

  // PRUEBA 4: Eliminar favorito
  it('deberia solicitar la eliminacion de un favorito', () => {
    component.remove(publicacion);

    expect(favoritosMock.toggleFavorito)
      .toHaveBeenCalledWith(publicacion);
  });

  // PRUEBA 5: Error al eliminar
  it('deberia mostrar un error al eliminar un favorito', () => {
    favoritosMock.toggleFavorito.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.remove(publicacion);

    expect(component.message())
      .toContain('No fue posible');
  });
});