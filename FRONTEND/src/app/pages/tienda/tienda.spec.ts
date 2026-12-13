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
      categoria: 'Moda'
    },
    {
      _id: '2',
      name: 'Teclado Gamer',
      description: 'Teclado mecanico',
      price: 150000,
      categoria: 'Gaming'
    }
  ];

  function responderCatalogo() {
    const req = httpMock.expectOne(`${API}/productos`);

    expect(req.request.method).toBe('GET');

    req.flush(productos);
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

    vi.spyOn(router, 'navigate')
      .mockResolvedValue(true);

    fixture = TestBed.createComponent(TiendaComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente tienda', () => {
    responderCatalogo();

    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado de carga
  it('deberia controlar el estado de carga del catalogo', () => {
    expect(component.loading()).toBe(true);

    responderCatalogo();

    expect(component.loading()).toBe(false);
  });

  // PRUEBA 3: Cargar productos
  it('deberia cargar todos los productos', () => {
    responderCatalogo();

    expect(component.products()).toEqual(productos);
    expect(component.products().length).toBe(2);
    expect(component.apiAvailable()).toBe(true);
  });

  // PRUEBA 4: Respuesta con objeto
  it('deberia aceptar una respuesta con la propiedad productos', () => {
    httpMock.expectOne(`${API}/productos`)
      .flush({ productos });

    expect(component.products()).toEqual(productos);
  });

  // PRUEBA 5: Catalogo vacio
  it('deberia aceptar un catalogo vacio', () => {
    httpMock.expectOne(`${API}/productos`)
      .flush([]);

    expect(component.products()).toEqual([]);
    expect(component.loading()).toBe(false);
  });

  // PRUEBA 6: API no disponible
  it('deberia mostrar productos de demostracion si falla la API', () => {
    httpMock.expectOne(`${API}/productos`)
      .flush(null, {
        status: 500,
        statusText: 'Server Error'
      });

    expect(component.apiAvailable()).toBe(false);
    expect(component.loading()).toBe(false);
    expect(component.products().length).toBe(2);

    expect(component.products()[0].id).toBe('demo-1');
  });

  // PRUEBA 7: Usuario sin sesion
  it('deberia redirigir al login si no hay sesion', () => {
    responderCatalogo();

    authMock.isAuthenticated.mockReturnValue(false);

    component.addToCart(productos[0]);

    expect(router.navigate).toHaveBeenCalledWith(
      ['/login'],
      { queryParams: { returnUrl: '/tienda' } }
    );

    expect(component.message())
      .toContain('Inicia sesión');

    httpMock.expectNone(`${API}/carrito/items`);
  });

  // PRUEBA 8: Agregar producto al carrito
  it('deberia agregar un producto al carrito mediante POST', () => {
    responderCatalogo();

    component.addToCart(productos[0]);

    const req = httpMock.expectOne(`${API}/carrito/items`);

    expect(req.request.method).toBe('POST');

    expect(req.request.body).toEqual({
      productoId: '1',
      cantidad: 1
    });

    req.flush({ mensaje: 'Producto agregado' });

    expect(component.message())
      .toBe('Camiseta KEFEX se añadió al carrito.');
  });

  // PRUEBA 9: Producto de demostracion
  it('deberia bloquear productos de demostracion', () => {
    responderCatalogo();

    component.addToCart({
      id: 'demo-1',
      name: 'Producto demo'
    });

    httpMock.expectNone(`${API}/carrito/items`);

    expect(component.message())
      .toContain('demostración');
  });

  // PRUEBA 10: Catalogo no disponible
  it('no deberia agregar productos cuando la API esta caida', () => {
    httpMock.expectOne(`${API}/productos`)
      .flush(null, {
        status: 503,
        statusText: 'Service Unavailable'
      });

    component.addToCart(component.products()[0]);

    httpMock.expectNone(`${API}/carrito/items`);

    expect(component.message())
      .toContain('El catálogo real aún no está disponible');
  });

  // PRUEBA 11: Error al agregar producto
  it('deberia mostrar errores al agregar al carrito', () => {
    responderCatalogo();

    component.addToCart(productos[0]);

    httpMock.expectOne(`${API}/carrito/items`)
      .flush(
        { mensaje: 'Stock insuficiente' },
        { status: 400, statusText: 'Bad Request' }
      );

    expect(component.message()).toBe('Stock insuficiente');
  });

  // PRUEBA 12: Normalizar nombre
  it('deberia aceptar nombres en ingles y espanol', () => {
    responderCatalogo();

    expect(component.name(productos[0]))
      .toBe('Camiseta KEFEX');

    expect(component.name(productos[1]))
      .toBe('Teclado Gamer');

    expect(component.name({}))
      .toBe('Producto KEFEX');
  });

  // PRUEBA 13: Normalizar descripcion
  it('deberia obtener la descripcion del producto', () => {
    responderCatalogo();

    expect(component.description(productos[0]))
      .toBe('Camiseta de prueba');

    expect(component.description(productos[1]))
      .toBe('Teclado mecanico');

    expect(component.description({}))
      .toBe('Descubre los detalles de este producto.');
  });

  // PRUEBA 14: Normalizar precio
  it('deberia obtener correctamente el precio', () => {
    responderCatalogo();

    expect(component.price(productos[0])).toBe(50000);
    expect(component.price(productos[1])).toBe(150000);
    expect(component.price({})).toBe(0);
  });

  // PRUEBA 15: Imagen externa
  it('deberia conservar una URL absoluta de imagen', () => {
    responderCatalogo();

    const url = 'https://example.com/producto.jpg';

    expect(component.imageUrl({ imagen: url })).toBe(url);
  });

  // PRUEBA 16: Imagen relativa
  it('deberia construir la URL de una imagen relativa', () => {
    responderCatalogo();

    const base = API.replace(/\/api\/?$/, '');

    expect(component.imageUrl({
      imagen: '/uploads/producto.jpg'
    })).toBe(`${base}/uploads/producto.jpg`);
  });

  // PRUEBA 17: Producto sin imagen
  it('deberia retornar una cadena vacia si no hay imagen', () => {
    responderCatalogo();

    expect(component.imageUrl({})).toBe('');
  });
});