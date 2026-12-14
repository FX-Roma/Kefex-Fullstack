import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { TiendaComponent } from './tienda';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../enviroments/enviroment';

describe('TiendaComponent', () => {
  let component: TiendaComponent;
  let fixture: ComponentFixture<TiendaComponent>;
  let httpMock: HttpTestingController;
  let router: Router;

  const API = environment.apiUrl;

  const authMock = {
    isAuthenticated: vi.fn()
  };

  const productos = [
    {
      _id: '1',
      nombre: 'Camiseta KEFEX',
      descripcion: 'Camiseta de prueba',
      precio: 50000,
      categoria: 'Moda',
      imagen: 'https://example.com/camiseta.jpg'
    },
    {
      _id: '2',
      name: 'Teclado Gamer',
      description: 'Teclado mecanico',
      price: 150000,
      categoria: 'Gaming'
    }
  ];

  function responderCatalogo(datos: any = productos): void {
    const req = httpMock.expectOne(`${API}/productos`);
    expect(req.request.method).toBe('GET');
    req.flush(datos);
    fixture.detectChanges();
  }

  function obtenerBotonAgregar(indice = 0): HTMLButtonElement {
    return fixture.nativeElement.querySelectorAll('.product-buy button')[indice] as HTMLButtonElement;
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    authMock.isAuthenticated.mockReturnValue(true);

    await TestBed.configureTestingModule({
      imports: [TiendaComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(TiendaComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('deberia crear el componente tienda', () => {
    responderCatalogo();
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.store-page')).toBeTruthy();
  });

  it('deberia mostrar el encabezado y el enlace al carrito', () => {
    responderCatalogo();

    const html: HTMLElement = fixture.nativeElement;
    expect(html.querySelector('.page-heading h1')?.textContent).toContain('La tienda');
    expect(html.querySelector('.eyebrow')?.textContent).toContain('Marketplace');
    expect(html.querySelector('.page-heading p')?.textContent)
      .toContain('Explora productos y toma decisiones');
    expect(html.querySelector('a[routerLink="/carrito"]')?.textContent)
      .toContain('Ver carrito');
  });

  it('deberia controlar el estado de carga del catalogo', () => {
    fixture.detectChanges();
    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.querySelector('.empty-state')?.textContent)
      .toContain('Cargando catálogo');

    responderCatalogo();

    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('.empty-state')).toBeNull();
  });

  it('deberia cargar todos los productos y mostrarlos en tarjetas', () => {
    responderCatalogo();

    expect(component.products()).toEqual(productos);
    expect(component.products().length).toBe(2);
    expect(component.apiAvailable()).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.product-card').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Camiseta KEFEX');
    expect(fixture.nativeElement.textContent).toContain('Teclado Gamer');
    expect(fixture.nativeElement.textContent).toContain('COMMUNITY VERIFIED');
  });

  it('deberia aceptar una respuesta con la propiedad productos', () => {
    httpMock.expectOne(`${API}/productos`).flush({ productos });
    fixture.detectChanges();

    expect(component.products()).toEqual(productos);
    expect(fixture.nativeElement.querySelectorAll('.product-card').length).toBe(2);
  });

  it('deberia aceptar un catalogo vacio y mostrar el estado vacio', () => {
    responderCatalogo([]);

    expect(component.products()).toEqual([]);
    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('.product-grid .empty-state')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('El catálogo está vacío');
    expect(fixture.nativeElement.textContent)
      .toContain('Cuando el equipo publique productos, aparecerán aquí.');
  });

  it('deberia mostrar productos de demostracion si falla la API', () => {
    httpMock.expectOne(`${API}/productos`).flush(null, {
      status: 500,
      statusText: 'Server Error'
    });
    fixture.detectChanges();

    expect(component.apiAvailable()).toBe(false);
    expect(component.loading()).toBe(false);
    expect(component.products().length).toBe(2);
    expect(component.products()[0].id).toBe('demo-1');
    expect(fixture.nativeElement.querySelector('.store-notice')?.textContent)
      .toContain('Vista de demostración');
    expect(fixture.nativeElement.querySelectorAll('.product-card').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('KEFEX Starter Pack');
    expect(fixture.nativeElement.textContent).toContain('Community Pick');
  });

  it('deberia mostrar el mensaje de estado cuando existe', () => {
    responderCatalogo();
    component.message.set('Producto agregado correctamente.');
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]');
    expect(status).toBeTruthy();
    expect(status.textContent).toContain('Producto agregado correctamente.');
  });

  it('deberia mostrar imagenes y texto alternativo de los productos', () => {
    responderCatalogo();

    const imagen = fixture.nativeElement.querySelector('.product-image') as HTMLImageElement;
    expect(imagen).toBeTruthy();
    expect(imagen.getAttribute('src')).toBe('https://example.com/camiseta.jpg');
    expect(imagen.getAttribute('alt')).toBe('Camiseta KEFEX');
  });

  it('deberia mostrar el arte alternativo cuando el producto no tiene imagen', () => {
    responderCatalogo([
      { _id: '3', nombre: 'Producto sin foto', precio: 1000 }
    ]);

    expect(fixture.nativeElement.querySelector('.product-image')).toBeNull();
    expect(fixture.nativeElement.querySelector('.product-orbit')?.textContent).toContain('K');
  });

  it('deberia limpiar la imagen fallida y mostrar el arte alternativo', () => {
    responderCatalogo([
      {
        _id: '4',
        nombre: 'Producto con imagen rota',
        imagen: 'https://example.com/rota.jpg',
        image: 'https://example.com/rota.jpg'
      }
    ]);

    const imagen = fixture.nativeElement.querySelector('.product-image') as HTMLImageElement;
    imagen.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(component.products()[0].imagen).toBe('');
    expect(component.products()[0].image).toBe('');
    expect(fixture.nativeElement.querySelector('.product-image')).toBeNull();
    expect(fixture.nativeElement.querySelector('.product-orbit')).toBeTruthy();
  });

  it('deberia mostrar el precio por confirmar cuando el precio es cero', () => {
    responderCatalogo([
      { _id: '5', nombre: 'Producto sin precio', precio: 0 }
    ]);

    expect(fixture.nativeElement.querySelector('.product-buy strong')?.textContent)
      .toContain('Precio por confirmar');
  });

  it('deberia mostrar el precio formateado en pesos colombianos', () => {
    responderCatalogo([productos[0]]);

    const precio = fixture.nativeElement.querySelector('.product-buy strong')?.textContent ?? '';
    expect(precio.replace(/\D/g, '')).toContain('50000');
  });

  it('deberia redirigir al login si no hay sesion', () => {
    responderCatalogo();
    authMock.isAuthenticated.mockReturnValue(false);

    obtenerBotonAgregar().click();
    fixture.detectChanges();

    expect(router.navigate).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: '/tienda' } }
    );
    expect(component.message()).toContain('Inicia sesión');
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('Inicia sesión');
    httpMock.expectNone(`${API}/carrito/items`);
  });

  it('deberia agregar un producto al carrito mediante POST desde el boton', () => {
    responderCatalogo();

    obtenerBotonAgregar().click();
    const req = httpMock.expectOne(`${API}/carrito/items`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ productoId: '1', cantidad: 1 });

    req.flush({ mensaje: 'Producto agregado' });
    fixture.detectChanges();

    expect(component.message()).toBe('Camiseta KEFEX se añadió al carrito.');
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('Camiseta KEFEX se añadió al carrito.');
  });

  it('deberia bloquear productos de demostracion', () => {
    responderCatalogo();

    component.addToCart({ id: 'demo-1', name: 'Producto demo' });
    fixture.detectChanges();

    httpMock.expectNone(`${API}/carrito/items`);
    expect(component.message()).toContain('demostración');
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('demostración');
  });

  it('no deberia agregar productos cuando la API esta caida', () => {
    httpMock.expectOne(`${API}/productos`).flush(null, {
      status: 503,
      statusText: 'Service Unavailable'
    });
    fixture.detectChanges();

    component.addToCart(component.products()[0]);
    fixture.detectChanges();

    httpMock.expectNone(`${API}/carrito/items`);
    expect(component.message()).toContain('El catálogo real aún no está disponible');
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('El catálogo real aún no está disponible');
  });

  it('deberia mostrar errores al agregar al carrito', () => {
    responderCatalogo();

    component.addToCart(productos[0]);
    httpMock.expectOne(`${API}/carrito/items`).flush(
      { mensaje: 'Stock insuficiente' },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();

    expect(component.message()).toBe('Stock insuficiente');
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent)
      .toContain('Stock insuficiente');
  });

  it('deberia aceptar nombres en ingles y espanol', () => {
    responderCatalogo();

    expect(component.name(productos[0])).toBe('Camiseta KEFEX');
    expect(component.name(productos[1])).toBe('Teclado Gamer');
    expect(component.name({})).toBe('Producto KEFEX');
  });

  it('deberia obtener la descripcion del producto', () => {
    responderCatalogo();

    expect(component.description(productos[0])).toBe('Camiseta de prueba');
    expect(component.description(productos[1])).toBe('Teclado mecanico');
    expect(component.description({})).toBe('Descubre los detalles de este producto.');
  });

  it('deberia obtener correctamente el precio', () => {
    responderCatalogo();

    expect(component.price(productos[0])).toBe(50000);
    expect(component.price(productos[1])).toBe(150000);
    expect(component.price({})).toBe(0);
  });

  it('deberia conservar una URL absoluta de imagen', () => {
    responderCatalogo();
    const url = 'https://example.com/producto.jpg';

    expect(component.imageUrl({ imagen: url })).toBe(url);
  });

  it('deberia construir la URL de una imagen relativa', () => {
    responderCatalogo();
    const base = API.replace(/\/api\/?$/, '');

    expect(component.imageUrl({ imagen: '/uploads/producto.jpg' }))
      .toBe(`${base}/uploads/producto.jpg`);
  });

  it('deberia retornar una cadena vacia si no hay imagen', () => {
    responderCatalogo();
    expect(component.imageUrl({})).toBe('');
  });
});
