import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { ProductosService } from './productos-service';
import { environment } from '../../enviroments/enviroment';

describe('ProductosService', () => {
  let service: ProductosService;
  let httpMock: HttpTestingController;

  const API = `${environment.apiUrl}/productos`;

  const productos = [
    {
      _id: '1',
      nombre: 'Camiseta KEFEX',
      precio: 50000,
      categoria: 'Moda'
    },
    {
      _id: '2',
      nombre: 'Teclado Gamer',
      precio: 150000,
      categoria: 'Gaming'
    }
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(ProductosService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // PRUEBA 1: Creacion del servicio
  it('deberia crearse el servicio', () => {
    expect(service).toBeTruthy();
  });

  // PRUEBA 2: Obtener todos los productos
  it('deberia obtener todos los productos mediante GET', () => {
    // Arrange
    let resultado: any;

    // Act
    service.obtenerTodos().subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('GET');

    req.flush(productos);

    // Assert
    expect(resultado.length).toBe(2);
    expect(resultado).toEqual(productos);
  });

  // PRUEBA 3: Catalogo vacio
  it('deberia retornar un arreglo vacio sin productos', () => {
    let resultado: any;

    service.obtenerTodos().subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(API);

    req.flush([]);

    expect(resultado).toEqual([]);
  });

  // PRUEBA 4: Obtener producto por ID
  it('deberia obtener un producto por su ID', () => {
    let resultado: any;

    service.obtenerPorId('1').subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(`${API}/1`);

    expect(req.request.method).toBe('GET');

    req.flush(productos[0]);

    expect(resultado).toEqual(productos[0]);
    expect(resultado.nombre).toBe('Camiseta KEFEX');
  });

  // PRUEBA 5: Crear producto
  it('deberia crear un producto mediante POST y FormData', () => {
    const datos = new FormData();

    datos.append('nombre', 'Camiseta KEFEX');
    datos.append('precio', '50000');
    datos.append('categoria', 'Moda');

    let resultado: any;

    service.crear(datos).subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(API);

    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);

    expect(req.request.body.get('nombre'))
      .toBe('Camiseta KEFEX');

    expect(req.request.body.get('precio'))
      .toBe('50000');

    req.flush(productos[0]);

    expect(resultado).toEqual(productos[0]);
  });

  // PRUEBA 6: Actualizar producto
  it('deberia actualizar un producto mediante PUT', () => {
    const datos = new FormData();

    datos.append('nombre', 'Camiseta Premium');
    datos.append('precio', '70000');

    const actualizado = {
      ...productos[0],
      nombre: 'Camiseta Premium',
      precio: 70000
    };

    let resultado: any;

    service.actualizar('1', datos).subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(`${API}/1`);

    expect(req.request.method).toBe('PUT');

    expect(req.request.body instanceof FormData)
      .toBe(true);

    expect(req.request.body.get('nombre'))
      .toBe('Camiseta Premium');

    req.flush(actualizado);

    expect(resultado).toEqual(actualizado);
  });

  // PRUEBA 7: Eliminar producto
  it('deberia eliminar un producto mediante DELETE', () => {
    let resultado: any;

    service.eliminar('1').subscribe(resp => {
      resultado = resp;
    });

    const req = httpMock.expectOne(`${API}/1`);

    expect(req.request.method).toBe('DELETE');

    const respuesta = {
      mensaje: 'Producto eliminado'
    };

    req.flush(respuesta);

    expect(resultado).toEqual(respuesta);
  });

  // PRUEBA 8: Error del servidor
  it('deberia manejar un error HTTP 500', () => {
    let error: any;

    service.obtenerTodos().subscribe({
      error: err => error = err
    });

    const req = httpMock.expectOne(API);

    req.flush(
      { mensaje: 'Error del servidor' },
      { status: 500, statusText: 'Server Error' }
    );

    expect(error.status).toBe(500);
  });

  // PRUEBA 9: Producto inexistente
  it('deberia manejar un producto no encontrado', () => {
    let error: any;

    service.obtenerPorId('999').subscribe({
      error: err => error = err
    });

    const req = httpMock.expectOne(`${API}/999`);

    req.flush(
      { mensaje: 'Producto no encontrado' },
      { status: 404, statusText: 'Not Found' }
    );

    expect(error.status).toBe(404);
  });
});
