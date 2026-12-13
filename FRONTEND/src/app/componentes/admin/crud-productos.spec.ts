import { TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { CrudProductosComponent } from './crud-productos';
import { ProductosService } from '../../core/services/productos-service';

describe('CrudProductosComponent', () => {
  let component: CrudProductosComponent;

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
    }).overrideComponent(CrudProductosComponent, {
      set: { template: '' }
    }).compileComponents();

    component = TestBed.createComponent(
      CrudProductosComponent
    ).componentInstance;

    component.ngOnInit();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // PRUEBA 1: Creacion
  it('deberia crear el componente CRUD', () => {
    expect(component).toBeTruthy();
  });

  // PRUEBA 2: Cargar productos
  it('deberia cargar los productos al iniciar', () => {
    expect(productosMock.obtenerTodos).toHaveBeenCalled();
    expect(component.productos()).toEqual([producto]);
    expect(component.cargando()).toBe(false);
  });

  // PRUEBA 3: Estado de carga
  it('deberia controlar el estado de carga', () => {
    const respuesta = new Subject<any>();

    productosMock.obtenerTodos.mockReturnValue(respuesta);

    component.obtenerProductos();

    expect(component.cargando()).toBe(true);

    respuesta.next([producto]);
    respuesta.complete();

    expect(component.cargando()).toBe(false);
  });

  // PRUEBA 4: Preparar creacion
  it('deberia abrir el formulario de creacion', () => {
    component.prepararCrear();

    expect(component.modo()).toBe('crear');
    expect(component.mostrarFormulario()).toBe(true);
    expect(component.productoForm.nombre).toBe('');
    expect(component.archivoSeleccionado).toBeNull();
  });

  // PRUEBA 5: Preparar edicion
  it('deberia cargar los datos del producto a editar', () => {
    component.prepararEditar(producto);

    expect(component.modo()).toBe('editar');
    expect(component.productoForm).toEqual(producto);
    expect(component.productoForm).not.toBe(producto);
    expect(component.mostrarFormulario()).toBe(true);
  });

  // PRUEBA 6: Campos obligatorios
  it('deberia rechazar un formulario incompleto', () => {
    component.prepararCrear();
    component.guardarProducto();

    expect(component.error())
      .toBe('Completa todos los campos obligatorios.');

    expect(productosMock.crear).not.toHaveBeenCalled();
  });

  // PRUEBA 7: Imagen obligatoria
  it('deberia exigir una imagen al crear un producto', () => {
    component.prepararCrear();
    component.productoForm = { ...producto };

    component.guardarProducto();

    expect(component.error()).toBe('Selecciona una imagen.');
    expect(productosMock.crear).not.toHaveBeenCalled();
  });

  // PRUEBA 8: Crear producto
  it('deberia crear un producto con FormData', () => {
    component.prepararCrear();
    component.productoForm = { ...producto };

    component.archivoSeleccionado = new File(
      ['imagen'],
      'camiseta.jpg',
      { type: 'image/jpeg' }
    );

    component.guardarProducto();

    expect(productosMock.crear).toHaveBeenCalledTimes(1);

    const datos = productosMock.crear.mock.calls[0][0];

    expect(datos.get('nombre')).toBe('Camiseta KEFEX');
    expect(datos.get('precio')).toBe('50000');
    expect(datos.get('imagen')).toBeInstanceOf(File);

    expect(component.mostrarFormulario()).toBe(false);
    expect(productosMock.obtenerTodos).toHaveBeenCalledTimes(2);
  });

  // PRUEBA 9: Actualizar producto
  it('deberia actualizar un producto existente', () => {
    component.prepararEditar(producto);
    component.productoForm.precio = 70000;

    component.guardarProducto();

    expect(productosMock.actualizar)
      .toHaveBeenCalledWith('1', expect.any(FormData));

    const datos = productosMock.actualizar.mock.calls[0][1];

    expect(datos.get('precio')).toBe('70000');
    expect(component.mostrarFormulario()).toBe(false);
  });

  // PRUEBA 10: Cancelar formulario
  it('deberia limpiar el formulario al cancelar', () => {
    component.prepararEditar(producto);
    component.cancelarFormulario();

    expect(component.mostrarFormulario()).toBe(false);
    expect(component.productoForm.nombre).toBe('');
    expect(component.archivoSeleccionado).toBeNull();
  });

  // PRUEBA 11: Eliminar producto
  it('deberia eliminar un producto al confirmar', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.eliminarProducto(producto);

    expect(productosMock.eliminar).toHaveBeenCalledWith('1');
    expect(productosMock.obtenerTodos).toHaveBeenCalledTimes(2);
  });

  // PRUEBA 12: Cancelar eliminacion
  it('no deberia eliminar si el usuario cancela', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.eliminarProducto(producto);

    expect(productosMock.eliminar).not.toHaveBeenCalled();
  });

  // PRUEBA 13: Error al cargar
  it('deberia manejar errores al cargar productos', () => {
    productosMock.obtenerTodos.mockReturnValue(
      throwError(() => new Error('Error de conexion'))
    );

    component.obtenerProductos();

    expect(component.error())
      .toBe('No se pudieron cargar los productos.');

    expect(component.cargando()).toBe(false);
  });

  // PRUEBA 14: Error al guardar
  it('deberia manejar errores al guardar productos', () => {
    productosMock.actualizar.mockReturnValue(
      throwError(() => ({
        error: { mensaje: 'Error al actualizar' }
      }))
    );

    component.prepararEditar(producto);
    component.guardarProducto();

    expect(component.error()).toBe('Error al actualizar');
    expect(component.cargando()).toBe(false);
  });
});