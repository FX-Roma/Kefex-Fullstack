import { Component, Input, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterLink, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { HomeComponent } from './home';
import { PublicacionesService } from '../../core/services/publicaciones.service';
import { FavoritosService } from '../../core/services/favoritos.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-publication-card',
  standalone: true,
  template: '<article class="publication-card-stub">{{ publication?.id }}</article>'
})
class PublicationCardStubComponent {
  @Input() publication: any;
}

@Component({
  selector: 'app-publication-composer',
  standalone: true,
  template: '<div class="publication-composer-stub">Crear publicación</div>'
})
class PublicationComposerStubComponent {}

describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;
  let component: HomeComponent;

  let publicaciones: ReturnType<typeof signal<any[]>>;
  let obtenerPublicaciones: ReturnType<typeof vi.fn>;
  let cargarFavoritos: ReturnType<typeof vi.fn>;
  let isAuthenticated: ReturnType<typeof vi.fn>;

  const postUno = {
    id: '1',
    titulo: 'Diseño',
    descripcion: 'Primera publicación',
    imagenUrl: '',
    categoria: 'General',
    autor: { id: '1', nombre: 'Ana', avatarUrl: '', username: 'ana' },
    likesCount: 2,
    fechaCreacion: ''
  };

  const postDos = {
    ...postUno,
    id: '2',
    titulo: 'Tecnología',
    descripcion: 'Segunda publicación',
    likesCount: 10
  };

  const listaPosts = [postUno, postDos];

  function crearComponente(): void {
    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    publicaciones = signal<any[]>([...listaPosts]);
    obtenerPublicaciones = vi.fn().mockReturnValue(of(listaPosts));
    cargarFavoritos = vi.fn();
    isAuthenticated = vi.fn().mockReturnValue(true);

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        {
          provide: PublicacionesService,
          useValue: {
            publicaciones,
            obtenerPublicaciones
          }
        },
        {
          provide: FavoritosService,
          useValue: { cargarFavoritos }
        },
        {
          provide: AuthService,
          useValue: { isAuthenticated }
        }
      ]
    }).overrideComponent(HomeComponent, {
      set: {
        imports: [
          RouterLink,
          PublicationCardStubComponent,
          PublicationComposerStubComponent
        ]
      }
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    vi.restoreAllMocks();
  });

  it('deberia crear el componente y mostrar el contenido principal', () => {
    crearComponente();

    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.home-container')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hero-section')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hero-title').textContent)
      .toContain('Decide mejor con');
  });

  it('deberia mostrar la insignia, descripcion y estadisticas del hero', () => {
    crearComponente();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('.hero-badge')?.textContent)
      .toContain('COMUNIDAD DE RESEÑAS');
    expect(html.querySelector('.hero-description')?.textContent)
      .toContain('Descubre opiniones honestas');
    expect(html.querySelectorAll('.stat-box').length).toBe(3);
    expect(html.querySelector('.hero-stats')?.textContent).toContain('360°');
  });

  it('deberia cargar publicaciones al iniciar', () => {
    crearComponente();

    expect(obtenerPublicaciones).toHaveBeenCalledWith({ limit: 30 });
    expect(component.loading()).toBe(false);
    expect(component.errorMessage()).toBe('');
  });

  it('deberia cargar favoritos cuando el usuario esta autenticado', () => {
    crearComponente();

    expect(isAuthenticated).toHaveBeenCalled();
    expect(cargarFavoritos).toHaveBeenCalledTimes(1);
  });

  it('no deberia cargar favoritos cuando el usuario no esta autenticado', () => {
    isAuthenticated.mockReturnValue(false);
    crearComponente();

    expect(cargarFavoritos).not.toHaveBeenCalled();
    expect(obtenerPublicaciones).toHaveBeenCalledWith({ limit: 30 });
  });

  it('deberia mostrar los controles de las pestañas', () => {
    crearComponente();

    const tabs = fixture.nativeElement.querySelectorAll('.feed-tabs .tab-btn');
    expect(tabs.length).toBe(4);
    expect(fixture.nativeElement.querySelector('.feed-tabs').textContent)
      .toContain('Para ti');
    expect(fixture.nativeElement.querySelector('.feed-tabs').textContent)
      .toContain('Siguiendo');
    expect(fixture.nativeElement.querySelector('.feed-tabs').textContent)
      .toContain('Tendencias');
  });

  it('deberia mostrar explore como pestaña activa inicialmente', () => {
    crearComponente();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.feed-tabs button')
    ).find((elemento: any) => elemento.textContent.includes('Para ti')) as HTMLElement;

    expect(component.selectedTab()).toBe('explore');
    expect(boton.classList).toContain('active');
  });

  it('deberia cambiar a explore desde el boton Para ti', () => {
    crearComponente();
    component.setTab('following');
    fixture.detectChanges();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.feed-tabs button')
    ).find((elemento: any) => elemento.textContent.includes('Para ti')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.selectedTab()).toBe('explore');
    expect(component.visiblePublications()).toEqual(listaPosts);
    expect(boton.classList).toContain('active');
  });

  it('deberia cambiar a following desde el boton Siguiendo', () => {
    crearComponente();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.feed-tabs button')
    ).find((elemento: any) => elemento.textContent.includes('Siguiendo')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.selectedTab()).toBe('following');
    expect(component.visiblePublications()).toEqual([]);
    expect(boton.classList).toContain('active');
    expect(fixture.nativeElement.querySelector('.empty-feed')).toBeTruthy();
    expect(fixture.nativeElement.textContent)
      .toContain('Tu feed de seguidos está listo para una próxima etapa.');
  });

  it('deberia cambiar a trending desde el boton Tendencias', () => {
    crearComponente();

    const boton = Array.from(
      fixture.nativeElement.querySelectorAll('.feed-tabs button')
    ).find((elemento: any) => elemento.textContent.includes('Tendencias')) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.selectedTab()).toBe('trending');
    expect(component.visiblePublications().map((post: any) => post.id))
      .toEqual(['2', '1']);
    expect(boton.classList).toContain('active');
  });

  it('deberia ordenar tendencias sin mutar la lista original', () => {
    crearComponente();
    const ordenOriginal = component.posts().map((post: any) => post.id);

    component.setTab('trending');

    expect(component.visiblePublications().map((post: any) => post.id))
      .toEqual(['2', '1']);
    expect(component.posts().map((post: any) => post.id)).toEqual(ordenOriginal);
  });

  it('deberia mostrar las tarjetas de publicaciones en el feed', () => {
    crearComponente();

    expect(fixture.nativeElement.querySelectorAll('app-publication-card').length)
      .toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.publication-card-stub').length)
      .toBe(2);
  });

  it('deberia mostrar el componente para crear publicaciones', () => {
    crearComponente();

    expect(fixture.nativeElement.querySelector('app-publication-composer'))
      .toBeTruthy();
    expect(fixture.nativeElement.querySelector('.publication-composer-stub'))
      .toBeTruthy();
  });

  it('deberia mostrar el estado de carga mientras espera la respuesta', () => {
    const respuesta = new Subject<any>();
    obtenerPublicaciones.mockReturnValue(respuesta);
    crearComponente();

    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent)
      .toContain('Cargando experiencias');

    respuesta.next(listaPosts);
    respuesta.complete();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
  });

  it('deberia mostrar un mensaje de error cuando falla la carga', () => {
    obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );
    crearComponente();

    expect(component.loading()).toBe(false);
    expect(component.errorMessage())
      .toBe('No se pudo conectar con el servicio de publicaciones.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
      .toContain('No se pudo conectar');
  });

  it('deberia volver a cargar al pulsar Reintentar', () => {
    obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error inicial'))
    );
    crearComponente();
    expect(component.errorMessage()).not.toBe('');

    obtenerPublicaciones.mockReturnValue(of(listaPosts));
    fixture.nativeElement.querySelector('[role="alert"] button').click();
    fixture.detectChanges();

    expect(obtenerPublicaciones).toHaveBeenCalledTimes(2);
    expect(component.errorMessage()).toBe('');
    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('deberia limpiar el error y activar loading al volver a cargar', () => {
    obtenerPublicaciones.mockReturnValue(
      throwError(() => new Error('Error inicial'))
    );
    crearComponente();
    expect(component.errorMessage()).not.toBe('');

    const respuesta = new Subject<any>();
    obtenerPublicaciones.mockReturnValue(respuesta);
    component.loadFeed();
    fixture.detectChanges();

    expect(component.errorMessage()).toBe('');
    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeTruthy();

    respuesta.next(listaPosts);
    respuesta.complete();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
  });

  it('deberia mostrar el mensaje vacio de explore cuando no hay publicaciones', () => {
    publicaciones.set([]);
    crearComponente();

    expect(component.visiblePublications()).toEqual([]);
    expect(fixture.nativeElement.querySelector('.empty-feed')).toBeTruthy();
    expect(fixture.nativeElement.textContent)
      .toContain('Todavía no hay publicaciones.');
    expect(fixture.nativeElement.textContent)
      .toContain('Sé parte de las primeras experiencias compartidas en KEFEX.');
  });

  it('deberia mostrar el mensaje vacio de following cuando no hay seguidos', () => {
    publicaciones.set([]);
    crearComponente();
    component.setTab('following');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.empty-feed')).toBeTruthy();
    expect(fixture.nativeElement.textContent)
      .toContain('Tu feed de seguidos está listo para una próxima etapa.');
    expect(fixture.nativeElement.textContent)
      .toContain('Cuando exista el sistema de seguimiento');
  });

  it('deberia mostrar los temas de tendencia en el lateral', () => {
    crearComponente();

    const topics = fixture.nativeElement.querySelectorAll('.topic-chip');
    expect(component.trendingTopics.length).toBe(5);
    expect(topics.length).toBe(5);
    expect(fixture.nativeElement.querySelector('.tags-cloud').textContent)
      .toContain('#CompraSegura');
    expect(fixture.nativeElement.querySelector('.tags-cloud').textContent)
      .toContain('#ReseñasReales');
  });

  it('deberia mostrar el widget de comunidad y el enlace al foro', () => {
    crearComponente();

    expect(fixture.nativeElement.querySelector('.community-note')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.community-note').textContent)
      .toContain('Comunidad KEFEX');
    expect(fixture.nativeElement.querySelector('a[routerLink="/foro"]'))
      .toBeTruthy();
  });

  it('deberia mostrar enlaces para explorar categorias', () => {
    crearComponente();

    const enlacesExplorar = fixture.nativeElement.querySelectorAll(
      'a[routerLink="/explorar"]'
    );
    expect(enlacesExplorar.length).toBe(1);
    expect(fixture.nativeElement.querySelector('.feed-tabs a').textContent)
      .toContain('Explorar categorías');
  });

  it('deberia mostrar el feed con la etiqueta accesible correspondiente', () => {
    crearComponente();

    expect(fixture.nativeElement.querySelector(
      'section[aria-label="Feed de publicaciones KEFEX"]'
    )).toBeTruthy();
    expect(fixture.nativeElement.querySelector(
      'nav[aria-label="Filtros del feed"]'
    )).toBeTruthy();
  });

  it('deberia conservar la pestaña seleccionada al actualizar el feed', () => {
    crearComponente();
    component.setTab('trending');

    obtenerPublicaciones.mockReturnValue(of(listaPosts));
    component.loadFeed();
    fixture.detectChanges();

    expect(component.selectedTab()).toBe('trending');
    expect(component.visiblePublications().map((post: any) => post.id))
      .toEqual(['2', '1']);
  });
});
