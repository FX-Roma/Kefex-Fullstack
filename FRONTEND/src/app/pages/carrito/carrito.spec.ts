import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { CarritoComponent } from './carrito';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../enviroments/enviroment';

describe('CarritoComponent', () => {
  let component: CarritoComponent;
  let fixture: ComponentFixture<CarritoComponent>;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/carrito`;
  const usuarioId = '123';

  const authMock = {
    currentUser: signal<any>(null)
  };

  const productos = [
    {
      _id: 'item1',
      producto: {
        nombre: 'Camiseta KEFEX',
        precio: 50000
      },
      cantidad: 2
    },
    {
      _id: 'item2',
      producto: {
        name: 'Teclado Gamer',
        price: 150000
      },
      cantidad: 1
    }
  ];

  function crearComponente() {
    fixture = TestBed.createComponent(CarritoComponent);
    component = fixture.componentInstance;
  }

  function responderCargaInicial() {
    const req = httpMock.expectOne(`${API}/${usuarioId}`);

    expect(req.request.method).toBe('GET');

    req.flush({ productos });
  }

  beforeEach(async () => {
    authMock.currentUser.set({
      id: usuarioId,
      rol: 'user'
    });

    await TestBed.configureTestingModule({
      imports: [CarritoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente carrito', () => {
    crearComponente();
    responderCargaInicial();

    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Estado de carga
  it('deberia controlar el estado de carga', () => {
    crearComponente();

    expect(component.loading()).toBe(true);

    responderCargaInicial();

    expect(component.loading()).toBe(false);
  });

  // PRUEBA 3: Cargar productos
  it('deberia cargar los productos del usuario', () => {
    crearComponente();
    responderCargaInicial();

    expect(component.items()).toEqual(productos);
    expect(component.items().length).toBe(2);
    expect(component.userId()).toBe(usuarioId);
  });

  // PRUEBA 4: Calcular total
  it('deberia calcular correctamente el total del carrito', () => {
    crearComponente();
    responderCargaInicial();

    expect(component.total).toBe(250000);
  });

  // PRUEBA 5: Usuario sin sesion
  it('no deberia consultar el carrito sin usuario', () => {
    authMock.currentUser.set(null);

    crearComponente();

    expect(component.loading()).toBe(false);
    expect(component.items()).toEqual([]);

    httpMock.expectNone(`${API}/${usuarioId}`);
  });

  // PRUEBA 6: Incrementar cantidad
  it('deberia incrementar la cantidad de un producto', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[0], 1);

    const req = httpMock.expectOne(
      `${API}/${usuarioId}/items/item1`
    );

    expect(req.request.method).toBe('PUT');

    expect(req.request.body).toEqual({
      cantidad: 3
    });

    req.flush({});

    expect(component.items()[0].cantidad).toBe(3);
    expect(component.total).toBe(300000);
    expect(component.message()).toBe('Cantidad actualizada.');
  });

  // PRUEBA 7: Disminuir cantidad
  it('deberia disminuir la cantidad de un producto', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[0], -1);

    const req = httpMock.expectOne(
      `${API}/${usuarioId}/items/item1`
    );

    expect(req.request.body).toEqual({
      cantidad: 1
    });

    req.flush({});

    expect(component.items()[0].cantidad).toBe(1);
    expect(component.total).toBe(200000);
  });

  // PRUEBA 8: Cantidad minima
  it('no deberia permitir cantidades inferiores a uno', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[1], -1);

    const req = httpMock.expectOne(
      `${API}/${usuarioId}/items/item2`
    );

    expect(req.request.body).toEqual({
      cantidad: 1
    });

    req.flush({});

    expect(component.items()[1].cantidad).toBe(1);
  });

  // PRUEBA 9: Eliminar producto
  it('deberia eliminar un producto del carrito', () => {
    crearComponente();
    responderCargaInicial();

    component.removeItem(productos[0]);

    const req = httpMock.expectOne(
      `${API}/${usuarioId}/items/item1`
    );

    expect(req.request.method).toBe('DELETE');

    req.flush({});

    expect(component.items().length).toBe(1);
    expect(component.total).toBe(150000);

    expect(component.message())
      .toBe('Producto eliminado del carrito.');
  });

  // PRUEBA 10: Vaciar carrito
  it('deberia eliminar todos los productos del carrito', () => {
    crearComponente();
    responderCargaInicial();

    component.clear();

    const req = httpMock.expectOne(`${API}/${usuarioId}`);

    expect(req.request.method).toBe('DELETE');

    req.flush({});

    expect(component.items()).toEqual([]);
    expect(component.total).toBe(0);
    expect(component.message()).toBe('Carrito vaciado.');
  });

  // PRUEBA 11: Checkout vacio
  it('deberia bloquear el checkout con el carrito vacio', () => {
    crearComponente();

    httpMock.expectOne(`${API}/${usuarioId}`)
      .flush({ productos: [] });

    component.simulateCheckout();

    expect(component.message())
      .toContain('Añade al menos un producto');
  });

  // PRUEBA 12: Checkout simulado
  it('deberia simular el checkout sin procesar pagos reales', () => {
    crearComponente();
    responderCargaInicial();

    component.simulateCheckout();

    expect(component.message())
      .toContain('Simulación completada');

    expect(component.items().length).toBe(2);
  });

  // PRUEBA 13: Error de carga
  it('deberia mostrar un mensaje si falla la carga', () => {
    crearComponente();

    httpMock.expectOne(`${API}/${usuarioId}`)
      .flush(null, {
        status: 500,
        statusText: 'Server Error'
      });

    expect(component.loading()).toBe(false);

    expect(component.message())
      .toContain('No fue posible recuperar el carrito');
  });

  // PRUEBA 14: Error al actualizar
  it('deberia manejar errores al actualizar cantidades', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[0], 1);

    httpMock.expectOne(`${API}/${usuarioId}/items/item1`)
      .flush(
        { mensaje: 'Stock insuficiente' },
        { status: 400, statusText: 'Bad Request' }
      );

    expect(component.message()).toBe('Stock insuficiente');
    expect(component.items()[0].cantidad).toBe(2);
  });

  // PRUEBA 15: Producto sin ID
  it('no deberia modificar un producto sin identificador', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity({ cantidad: 1 }, 1);
    component.removeItem({ cantidad: 1 });

    expect(component.items().length).toBe(2);
    expect(component.total).toBe(250000);
  });
});