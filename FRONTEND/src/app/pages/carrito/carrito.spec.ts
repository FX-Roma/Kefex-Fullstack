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
    currentUser: signal<any>({
      id: usuarioId,
      rol: 'user'
    })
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
    fixture.detectChanges();
  }

  function responderCargaInicial(
    respuesta: any = { productos }
  ) {
    const req = httpMock.expectOne(`${API}/${usuarioId}`);
    expect(req.request.method).toBe('GET');
    req.flush(respuesta);
    fixture.detectChanges();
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

  it('deberia crear el componente y mostrar el encabezado', () => {
    crearComponente();

    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.cart-page')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Mi');
    expect(fixture.nativeElement.textContent).toContain('carrito');
    expect(fixture.nativeElement.textContent).toContain('Revisa los artículos');
    expect(fixture.nativeElement.querySelector('a[routerLink="/tienda"]')).toBeTruthy();

    responderCargaInicial();
  });

  it('deberia mostrar el estado de carga mientras espera la respuesta', () => {
    crearComponente();

    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Cargando carrito');
    expect(fixture.nativeElement.querySelector('.cart-empty')).toBeNull();

    responderCargaInicial();

    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('.cart-empty')).toBeNull();
  });

  it('deberia cargar y mostrar los productos del usuario', () => {
    crearComponente();
    responderCargaInicial();

    expect(component.items()).toEqual(productos);
    expect(component.userId()).toBe(usuarioId);
    expect(fixture.nativeElement.textContent).toContain('Camiseta KEFEX');
    expect(fixture.nativeElement.textContent).toContain('Teclado Gamer');
    expect(fixture.nativeElement.querySelectorAll('.cart-row').length).toBe(2);
  });

  it('deberia calcular el total del carrito', () => {
    crearComponente();
    responderCargaInicial();

    expect(component.total).toBe(250000);
    expect(fixture.nativeElement.querySelector('.cart-summary').textContent)
      .toMatch(/250[,.]000/);
  });

  it('no deberia consultar el carrito cuando no hay una sesion activa', () => {
    authMock.currentUser.set(null);
    crearComponente();

    expect(component.loading()).toBe(false);
    expect(component.items()).toEqual([]);
    expect(component.userId()).toBe('');
    expect(fixture.nativeElement.querySelector('.cart-empty')).toBeTruthy();
    httpMock.expectNone(`${API}/${usuarioId}`);
  });

  it('deberia mostrar el carrito vacio cuando la API no devuelve productos', () => {
    crearComponente();
    responderCargaInicial({ productos: [] });

    expect(component.items()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Tu carrito está esperando');
    expect(fixture.nativeElement.textContent).toContain('Explora la tienda');
    expect(fixture.nativeElement.querySelector('.cart-layout')).toBeNull();
  });

  it('deberia aceptar la propiedad items cuando la respuesta no contiene productos', () => {
    crearComponente();
    responderCargaInicial({ items: productos });

    expect(component.items()).toEqual(productos);
    expect(fixture.nativeElement.querySelectorAll('.cart-row').length).toBe(2);
  });

  it('deberia mostrar el mensaje de error cuando falla la carga', () => {
    crearComponente();

    httpMock.expectOne(`${API}/${usuarioId}`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.message()).toContain('No fue posible recuperar el carrito');
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('No fue posible recuperar el carrito');
  });

  it('deberia incrementar la cantidad desde el boton del HTML', () => {
    crearComponente();
    responderCargaInicial();

    const botonAumentar = fixture.nativeElement.querySelector(
      '.cart-row:first-child button[aria-label="Aumentar cantidad"]'
    ) as HTMLButtonElement;

    botonAumentar.click();

    const req = httpMock.expectOne(`${API}/${usuarioId}/items/item1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ cantidad: 3 });
    req.flush({});
    fixture.detectChanges();

    expect(component.items()[0].cantidad).toBe(3);
    expect(component.total).toBe(300000);
    expect(component.message()).toBe('Cantidad actualizada.');
    expect(fixture.nativeElement.textContent).toContain('Cantidad actualizada.');
  });

  it('deberia disminuir la cantidad desde el boton del HTML', () => {
    crearComponente();
    responderCargaInicial();

    const botonDisminuir = fixture.nativeElement.querySelector(
      '.cart-row:first-child button[aria-label="Reducir cantidad"]'
    ) as HTMLButtonElement;

    expect(botonDisminuir.disabled).toBe(false);
    botonDisminuir.click();

    const req = httpMock.expectOne(`${API}/${usuarioId}/items/item1`);
    expect(req.request.body).toEqual({ cantidad: 1 });
    req.flush({});
    fixture.detectChanges();

    expect(component.items()[0].cantidad).toBe(1);
    expect(component.total).toBe(200000);
  });

  it('deberia deshabilitar la reduccion cuando la cantidad es uno', () => {
    crearComponente();
    responderCargaInicial();

    const botonDisminuir = fixture.nativeElement.querySelector(
      '.cart-row:nth-child(2) button[aria-label="Reducir cantidad"]'
    ) as HTMLButtonElement;

    expect(botonDisminuir.disabled).toBe(true);
  });

  it('deberia mantener la cantidad minima de uno', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[1], -1);

    const req = httpMock.expectOne(`${API}/${usuarioId}/items/item2`);
    expect(req.request.body).toEqual({ cantidad: 1 });
    req.flush({});
    fixture.detectChanges();

    expect(component.items()[1].cantidad).toBe(1);
  });

  it('deberia usar los productos devueltos dentro de carrito al actualizar', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[0], 1);

    const req = httpMock.expectOne(`${API}/${usuarioId}/items/item1`);
    req.flush({
      carrito: {
        productos: [{
          _id: 'item1',
          producto: { nombre: 'Camiseta KEFEX', precio: 50000 },
          cantidad: 4
        }]
      }
    });
    fixture.detectChanges();

    expect(component.items().length).toBe(1);
    expect(component.items()[0].cantidad).toBe(4);
  });

  it('deberia mostrar el mensaje del servidor cuando falla la actualizacion', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[0], 1);
    httpMock.expectOne(`${API}/${usuarioId}/items/item1`).flush(
      { mensaje: 'Stock insuficiente' },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();

    expect(component.message()).toBe('Stock insuficiente');
    expect(component.items()[0].cantidad).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Stock insuficiente');
  });

  it('deberia mostrar un mensaje generico cuando falla la actualizacion sin mensaje', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity(productos[0], 1);
    httpMock.expectOne(`${API}/${usuarioId}/items/item1`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );

    expect(component.message()).toBe('No fue posible actualizar la cantidad.');
  });

  it('deberia eliminar un producto desde el boton del HTML', () => {
    crearComponente();
    responderCargaInicial();

    const botonEliminar = fixture.nativeElement.querySelector(
      '.cart-row:first-child .remove-item'
    ) as HTMLButtonElement;
    botonEliminar.click();

    const req = httpMock.expectOne(`${API}/${usuarioId}/items/item1`);
    expect(req.request.method).toBe('DELETE');
    req.flush({});
    fixture.detectChanges();

    expect(component.items().length).toBe(1);
    expect(component.total).toBe(150000);
    expect(component.message()).toBe('Producto eliminado del carrito.');
    expect(fixture.nativeElement.textContent).not.toContain('Camiseta KEFEX');
  });

  it('deberia usar los productos devueltos dentro de carrito al eliminar', () => {
    crearComponente();
    responderCargaInicial();

    component.removeItem(productos[0]);

    const req = httpMock.expectOne(`${API}/${usuarioId}/items/item1`);
    req.flush({ carrito: { productos: [productos[1]] } });
    fixture.detectChanges();

    expect(component.items()).toEqual([productos[1]]);
  });

  it('deberia mostrar error cuando falla la eliminacion de un producto', () => {
    crearComponente();
    responderCargaInicial();

    component.removeItem(productos[0]);
    httpMock.expectOne(`${API}/${usuarioId}/items/item1`).flush(
      { mensaje: 'No se puede eliminar' },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(component.message()).toBe('No se puede eliminar');
    expect(component.items().length).toBe(2);
  });

  it('deberia mostrar un error generico cuando falla la eliminacion', () => {
    crearComponente();
    responderCargaInicial();

    component.removeItem(productos[0]);
    httpMock.expectOne(`${API}/${usuarioId}/items/item1`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );

    expect(component.message()).toBe('No fue posible eliminar el producto.');
  });

  it('deberia vaciar el carrito desde el boton del HTML', () => {
    crearComponente();
    responderCargaInicial();

    const botonVaciar = fixture.nativeElement.querySelector(
      '.cart-items > .btn-ghost'
    ) as HTMLButtonElement;
    botonVaciar.click();

    const req = httpMock.expectOne(`${API}/${usuarioId}`);
    expect(req.request.method).toBe('DELETE');
    req.flush({});
    fixture.detectChanges();

    expect(component.items()).toEqual([]);
    expect(component.total).toBe(0);
    expect(component.message()).toBe('Carrito vaciado.');
    expect(fixture.nativeElement.textContent).toContain('Carrito vaciado.');
    expect(fixture.nativeElement.querySelector('.cart-empty')).toBeTruthy();
  });

  it('deberia mostrar un error cuando falla el vaciado del carrito', () => {
    crearComponente();
    responderCargaInicial();

    component.clear();
    httpMock.expectOne(`${API}/${usuarioId}`).flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();

    expect(component.message()).toBe('No fue posible vaciar el carrito.');
    expect(component.items().length).toBe(2);
  });

  it('deberia bloquear la simulacion del checkout con el carrito vacio', () => {
    crearComponente();
    responderCargaInicial({ productos: [] });

    component.simulateCheckout();
    fixture.detectChanges();

    expect(component.message()).toContain('Añade al menos un producto');
    expect(fixture.nativeElement.textContent).toContain('Añade al menos un producto');
  });

  it('deberia mostrar el resumen y simular checkout sin procesar pagos', () => {
    crearComponente();
    responderCargaInicial();

    expect(fixture.nativeElement.textContent).toContain('Subtotal');
    expect(fixture.nativeElement.textContent).toContain('El checkout está en modo de preparación');

    const botonCheckout = fixture.nativeElement.querySelector(
      '.cart-summary .btn-primary'
    ) as HTMLButtonElement;
    botonCheckout.click();
    fixture.detectChanges();

    expect(component.message()).toContain('Simulación completada');
    expect(component.items().length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('no se procesó ningún pago');
  });

  it('deberia mostrar el nombre alternativo y los valores predeterminados del producto', () => {
    const productoSinDatos = [{
      _id: 'item3',
      producto: {},
      cantidad: 0
    }];

    crearComponente();
    responderCargaInicial({ productos: productoSinDatos });

    expect(fixture.nativeElement.textContent).toContain('Producto KEFEX');
    expect(fixture.nativeElement.textContent).toContain('1');
    expect(component.total).toBe(0);
  });

  it('deberia calcular el total usando precio y cantidad predeterminados', () => {
    crearComponente();
    responderCargaInicial({
      productos: [
        { _id: 'item4', producto: { precio: 25000 } },
        { _id: 'item5', producto: { price: 10000 }, cantidad: 3 }
      ]
    });

    expect(component.total).toBe(55000);
  });

  it('no deberia actualizar ni eliminar elementos sin identificador', () => {
    crearComponente();
    responderCargaInicial();

    component.updateQuantity({ cantidad: 1 }, 1);
    component.removeItem({ cantidad: 1 });

    expect(component.items().length).toBe(2);
    expect(component.total).toBe(250000);
    httpMock.expectNone(`${API}/${usuarioId}/items/undefined`);
  });
});
