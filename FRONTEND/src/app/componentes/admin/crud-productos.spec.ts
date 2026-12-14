
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { CrudProductosComponent } from './crud-productos';
import { ProductosService } from '../../core/services/productos-service';

describe('CrudProductosComponent', () => {
  let component: CrudProductosComponent;
  let fixture: ComponentFixture<CrudProductosComponent>;
  let element: HTMLElement;

  const producto = {
    _id: '1',
    nombre: 'Camiseta KEFEX',
    descripcion: 'Camiseta de prueba',
    precio: 50000,
    categoria: 'Moda',
    imagen: 'camiseta.jpg',
    stock: 10,
    valoracion: 5
  };

  const productosMock = {
    obtenerTodos: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    productosMock.obtenerTodos.mockReturnValue(of([producto]));
    productosMock.crear.mockReturnValue(of(producto));
    productosMock.actualizar.mockReturnValue(of(producto));
    productosMock.eliminar.mockReturnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [CrudProductosComponent],
      providers: [
        {
          provide: ProductosService,
          useValue: productosMock
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CrudProductosComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deberia crear el componente CRUD', () => {
    expect(component).toBeTruthy();
    expect(element.querySelector('.crud-container')).toBeTruthy();
  });

  it('deberia cargar los productos al iniciar', () => {
    expect(productosMock.obtenerTodos).toHaveBeenCalledTimes(1);
    expect(component.productos()).toEqual([producto]);
    expect(component.cargando()).toBe(false);
  });

  it('deberia mostrar el encabezado de administracion', () => {
    expect(element.textContent).toContain('Administración de productos');
    expect(element.textContent).toContain('Gestiona el catálogo de KEFEX.');
  });

  it('deberia mostrar el boton para crear productos', () => {
    const boton = element.querySelector(
      '.btn-nuevo'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();
    expect(boton.textContent).toContain('Nuevo producto');
  });

  it('deberia abrir el formulario al pulsar nuevo producto', () => {
    const boton = element.querySelector(
      '.btn-nuevo'
    ) as HTMLButtonElement;

    boton.click();
    fixture.detectChanges();

    expect(component.mostrarFormulario()).toBe(true);
    expect(component.modo()).toBe('crear');
    expect(element.querySelector('.formulario')).toBeTruthy();
    expect(element.textContent).toContain('Registrar producto');
  });

  it('deberia crear un formulario vacio', () => {
    const formulario = component.productoVacio();

    expect(formulario).toEqual({
      nombre: '',
      descripcion: '',
      precio: 0,
      categoria: '',
      imagen: '',
      stock: 0,
      valoracion: 0
    });
  });

  it('deberia mostrar todos los campos del formulario', () => {
    component.prepararCrear();
    fixture.detectChanges();

    expect(element.querySelector('input[name="nombre"]')).toBeTruthy();
    expect(element.querySelector('textarea[name="descripcion"]')).toBeTruthy();
    expect(element.querySelector('input[name="precio"]')).toBeTruthy();
    expect(element.querySelector('select[name="categoria"]')).toBeTruthy();
    expect(element.querySelector('input[name="stock"]')).toBeTruthy();
    expect(element.querySelector('input[name="valoracion"]')).toBeTruthy();
    expect(element.querySelector('input[type="file"]')).toBeTruthy();
  });

  it('deberia mostrar las opciones de categoria', () => {
    component.prepararCrear();
    fixture.detectChanges();

    const opciones = Array.from(
      element.querySelectorAll('select[name="categoria"] option')
    ).map(opcion => opcion.textContent?.trim());

    expect(opciones).toEqual([
      'Seleccionar',
      'Tecnología',
      'Ropa',
      'Belleza',
      'Deporte',
      'Videojuegos',
      'Hogar',
      'Música',
      'Mascotas'
    ]);
  });

  it('deberia cargar los datos del producto al editar', () => {
    component.prepararEditar(producto);
    fixture.detectChanges();

    expect(component.modo()).toBe('editar');
    expect(component.productoForm).toEqual(producto);
    expect(component.productoForm).not.toBe(producto);
    expect(component.mostrarFormulario()).toBe(true);
    expect(element.textContent).toContain('Editar producto');
  });

  it('deberia preparar la edicion desde el boton del HTML', () => {
    const boton = element.querySelector(
      '.btn-editar'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();

    boton.click();
    fixture.detectChanges();

    expect(component.modo()).toBe('editar');
    expect(component.productoForm.nombre).toBe('Camiseta KEFEX');
  });

  it('deberia mostrar la tabla de productos registrados', () => {
    expect(element.querySelector('.tabla-productos')).toBeTruthy();
    expect(element.querySelector('table')).toBeTruthy();
    expect(element.querySelectorAll('thead th').length).toBe(5);
    expect(element.textContent).toContain('Productos registrados');
  });

  it('deberia mostrar los datos del producto en la tabla', () => {
    const fila = element.querySelector('tbody tr');

    expect(fila).toBeTruthy();
    expect(fila?.textContent).toContain('Camiseta KEFEX');
    expect(fila?.textContent).toContain('Moda');
    expect(fila?.textContent).toContain('10');
  });

  it('deberia mostrar el mensaje cuando no hay productos', () => {
    component.productos.set([]);
    fixture.detectChanges();

    expect(element.textContent).toContain('No hay productos registrados.');
    expect(element.querySelector('table')).toBeNull();
  });

  it('deberia mostrar el estado de carga', () => {
    const respuesta = new Subject<any>();

    productosMock.obtenerTodos.mockReturnValue(respuesta);

    component.obtenerProductos();
    fixture.detectChanges();

    expect(component.cargando()).toBe(true);
    expect(element.textContent).toContain('Cargando productos...');

    respuesta.next([producto]);
    respuesta.complete();
    fixture.detectChanges();

    expect(component.cargando()).toBe(false);
    expect(element.querySelector('table')).toBeTruthy();
  });

  it('deberia mostrar un error cuando falla la carga', () => {
    productosMock.obtenerTodos.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.obtenerProductos();
    fixture.detectChanges();

    expect(component.error()).toBe('No se pudieron cargar los productos.');
    expect(element.textContent).toContain(
      'No se pudieron cargar los productos.'
    );
    expect(component.cargando()).toBe(false);
  });

  it('deberia rechazar un formulario incompleto', () => {
    component.prepararCrear();
    component.guardarProducto();
    fixture.detectChanges();

    expect(component.error())
      .toBe('Completa todos los campos obligatorios.');

    expect(productosMock.crear).not.toHaveBeenCalled();
    expect(element.textContent)
      .toContain('Completa todos los campos obligatorios.');
  });

  it('deberia exigir una imagen al crear un producto', () => {
    component.prepararCrear();
    component.productoForm = { ...producto };

    component.guardarProducto();
    fixture.detectChanges();

    expect(component.error()).toBe('Selecciona una imagen.');
    expect(productosMock.crear).not.toHaveBeenCalled();
  });

  it('deberia seleccionar una imagen', () => {
    const archivo = new File(
      ['imagen'],
      'camiseta.jpg',
      { type: 'image/jpeg' }
    );

    const input = document.createElement('input');
    input.type = 'file';

    Object.defineProperty(input, 'files', {
      value: [archivo]
    });

    const evento = {
      target: input
    } as unknown as Event;

    vi.spyOn(console, 'log').mockImplementation(() => {});

    component.seleccionarImagen(evento);

    expect(component.archivoSeleccionado).toBe(archivo);
  });

  it('deberia dejar el archivo seleccionado en null si no hay archivo', () => {
    const input = document.createElement('input');
    input.type = 'file';

    Object.defineProperty(input, 'files', {
      value: null
    });

    vi.spyOn(console, 'log').mockImplementation(() => {});

    component.seleccionarImagen({
      target: input
    } as unknown as Event);

    expect(component.archivoSeleccionado).toBeNull();
  });

  it('deberia seleccionar una imagen desde el campo del HTML', () => {
    component.prepararCrear();
    fixture.detectChanges();

    const archivo = new File(
      ['imagen'],
      'producto.jpg',
      { type: 'image/jpeg' }
    );

    const input = element.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;

    Object.defineProperty(input, 'files', {
      configurable: true,
      value: [archivo]
    });

    vi.spyOn(console, 'log').mockImplementation(() => {});

    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.archivoSeleccionado).toBe(archivo);
  });

  it('deberia crear un producto con FormData', () => {
    component.prepararCrear();
    component.productoForm = { ...producto };

    component.archivoSeleccionado = new File(
      ['imagen'],
      'camiseta.jpg',
      { type: 'image/jpeg' }
    );

    component.guardarProducto();
    fixture.detectChanges();

    expect(productosMock.crear).toHaveBeenCalledTimes(1);

    const datos = productosMock.crear.mock.calls[0][0];

    expect(datos).toBeInstanceOf(FormData);
    expect(datos.get('nombre')).toBe('Camiseta KEFEX');
    expect(datos.get('descripcion')).toBe('Camiseta de prueba');
    expect(datos.get('precio')).toBe('50000');
    expect(datos.get('categoria')).toBe('Moda');
    expect(datos.get('stock')).toBe('10');
    expect(datos.get('valoracion')).toBe('5');
    expect(datos.get('imagen')).toBeInstanceOf(File);

    expect(component.mostrarFormulario()).toBe(false);
    expect(productosMock.obtenerTodos).toHaveBeenCalledTimes(2);
  });

  it('deberia usar valores predeterminados para campos numericos vacios', () => {
    component.prepararCrear();

    component.productoForm = {
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      categoria: producto.categoria,
      precio: undefined,
      stock: undefined,
      valoracion: undefined
    };

    component.archivoSeleccionado = new File(
      ['imagen'],
      'camiseta.jpg',
      { type: 'image/jpeg' }
    );

    component.guardarProducto();

    const datos = productosMock.crear.mock.calls[0][0];

    expect(datos.get('precio')).toBe('0');
    expect(datos.get('stock')).toBe('0');
    expect(datos.get('valoracion')).toBe('0');
  });

  it('deberia actualizar un producto existente', () => {
    component.prepararEditar(producto);
    component.productoForm.precio = 70000;

    component.guardarProducto();
    fixture.detectChanges();

    expect(productosMock.actualizar)
      .toHaveBeenCalledWith('1', expect.any(FormData));

    const datos = productosMock.actualizar.mock.calls[0][1];

    expect(datos.get('precio')).toBe('70000');
    expect(component.mostrarFormulario()).toBe(false);
    expect(productosMock.obtenerTodos).toHaveBeenCalledTimes(2);
  });

  it('deberia permitir actualizar sin seleccionar una nueva imagen', () => {
    component.prepararEditar(producto);

    expect(component.archivoSeleccionado).toBeNull();

    component.guardarProducto();

    expect(productosMock.actualizar).toHaveBeenCalledTimes(1);
  });

  it('deberia mostrar el estado de guardado en el formulario', () => {
    const respuesta = new Subject<any>();

    productosMock.crear.mockReturnValue(respuesta);

    component.prepararCrear();
    component.productoForm = { ...producto };
    component.archivoSeleccionado = new File(
      ['imagen'],
      'camiseta.jpg',
      { type: 'image/jpeg' }
    );

    component.guardarProducto();
    fixture.detectChanges();

    const boton = element.querySelector(
      '.botones-formulario button[type="submit"]'
    ) as HTMLButtonElement;

    expect(component.cargando()).toBe(true);
    expect(boton.disabled).toBe(true);
    expect(boton.textContent).toContain('Guardando...');

    respuesta.next(producto);
    respuesta.complete();
    fixture.detectChanges();

    expect(component.cargando()).toBe(false);
  });

  it('deberia mostrar un error del servidor al guardar', () => {
    productosMock.actualizar.mockReturnValue(
      throwError(() => ({
        error: { mensaje: 'Error al actualizar' }
      }))
    );

    component.prepararEditar(producto);
    component.guardarProducto();
    fixture.detectChanges();

    expect(component.error()).toBe('Error al actualizar');
    expect(component.cargando()).toBe(false);
    expect(element.textContent).toContain('Error al actualizar');
  });

  it('deberia mostrar un error generico al guardar', () => {
    productosMock.actualizar.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.prepararEditar(producto);
    component.guardarProducto();
    fixture.detectChanges();

    expect(component.error()).toBe('No se pudo guardar el producto.');
    expect(component.cargando()).toBe(false);
  });

  it('deberia limpiar el formulario al cancelar', () => {
    component.prepararEditar(producto);
    component.cancelarFormulario();
    fixture.detectChanges();

    expect(component.mostrarFormulario()).toBe(false);
    expect(component.productoForm.nombre).toBe('');
    expect(component.archivoSeleccionado).toBeNull();
    expect(element.querySelector('.formulario')).toBeNull();
  });

  it('deberia cancelar el formulario desde el boton del HTML', () => {
    component.prepararCrear();
    fixture.detectChanges();

    const boton = element.querySelector(
      '.btn-cancelar'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();

    boton.click();
    fixture.detectChanges();

    expect(component.mostrarFormulario()).toBe(false);
    expect(element.querySelector('.formulario')).toBeNull();
  });

  it('deberia eliminar un producto al confirmar', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.eliminarProducto(producto);

    expect(window.confirm).toHaveBeenCalledWith(
      '¿Eliminar Camiseta KEFEX?'
    );

    expect(productosMock.eliminar).toHaveBeenCalledWith('1');
    expect(productosMock.obtenerTodos).toHaveBeenCalledTimes(2);
  });

  it('deberia eliminar un producto desde el boton del HTML', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const boton = element.querySelector(
      '.btn-eliminar'
    ) as HTMLButtonElement;

    expect(boton).toBeTruthy();

    boton.click();
    fixture.detectChanges();

    expect(productosMock.eliminar).toHaveBeenCalledWith('1');
  });

  it('no deberia eliminar si el usuario cancela', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.eliminarProducto(producto);

    expect(productosMock.eliminar).not.toHaveBeenCalled();
  });

  it('deberia mostrar un error si falla la eliminacion', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    productosMock.eliminar.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.eliminarProducto(producto);
    fixture.detectChanges();

    expect(component.error()).toBe('No se pudo eliminar el producto.');
    expect(element.textContent).toContain(
      'No se pudo eliminar el producto.'
    );
  });

  it('deberia limpiar el error al preparar un nuevo producto', () => {
    component.error.set('Error anterior');

    component.prepararCrear();
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.mostrarFormulario()).toBe(true);
  });

  it('deberia limpiar el error al preparar la edicion', () => {
    component.error.set('Error anterior');

    component.prepararEditar(producto);
    fixture.detectChanges();

    expect(component.error()).toBe('');
    expect(component.modo()).toBe('editar');
  });

  it('deberia enviar el formulario desde el HTML', () => {
    component.prepararCrear();
    fixture.detectChanges();

    component.productoForm = { ...producto };
    component.archivoSeleccionado = new File(
      ['imagen'],
      'camiseta.jpg',
      { type: 'image/jpeg' }
    );

    fixture.detectChanges();

    const formulario = element.querySelector(
      '.formulario form'
    ) as HTMLFormElement;

    formulario.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true
      })
    );

    fixture.detectChanges();

    expect(productosMock.crear).toHaveBeenCalledTimes(1);
  });
});
