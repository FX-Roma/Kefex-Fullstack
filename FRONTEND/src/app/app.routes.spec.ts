import { routes } from './app.routes';
import { authGuard } from './core/guards/auth-guard';
import { adminGuard } from './core/guards/admin-guard';

describe('Configuración de rutas KEFEX', () => {
  const route = (path: string) => routes.find((item) => item.path === path);

  it('debería definir la ruta principal', () => {
    const home = route('');
    expect(home).toBeTruthy();
    expect(home?.title).toBe('KEFEX — Para ti');
    expect(typeof home?.loadComponent).toBe('function');
  });

  it('debería definir la ruta explorar', () => {
    const explorar = route('explorar');
    expect(explorar).toBeTruthy();
    expect(explorar?.title).toBe('KEFEX — Explorar');
    expect(typeof explorar?.loadComponent).toBe('function');
  });

  it('debería mantener la ruta alternativa explorer', () => {
    const explorer = route('explorer');
    expect(explorer).toBeTruthy();
    expect(explorer?.title).toBe('KEFEX — Explorer');
    expect(typeof explorer?.loadComponent).toBe('function');
  });

  it('debería redirigir home hacia la ruta principal', () => {
    expect(route('home')).toMatchObject({
      path: 'home',
      redirectTo: '',
      pathMatch: 'full',
    });
  });

  it('debería definir la ruta del foro', () => {
    const foro = route('foro');
    expect(foro?.title).toBe('KEFEX — Comunidad');
    expect(typeof foro?.loadComponent).toBe('function');
  });

  it('debería definir la ruta de inicio de sesión', () => {
    const login = route('login');
    expect(login?.title).toBe('KEFEX — Iniciar sesión');
    expect(typeof login?.loadComponent).toBe('function');
  });

  it('debería definir la ruta de registro', () => {
    const registro = route('registro');
    expect(registro?.title).toBe('KEFEX — Crear cuenta');
    expect(typeof registro?.loadComponent).toBe('function');
  });

  it('debería definir la ruta para recuperar contraseña', () => {
    const recuperar = route('recuperar-contraseña');
    expect(recuperar?.title).toBe('KEFEX — Recuperar contraseña');
    expect(typeof recuperar?.loadComponent).toBe('function');
  });

  it('debería proteger la ruta perfil con authGuard', () => {
    const perfil = route('perfil');
    expect(perfil?.title).toBe('KEFEX — Mi perfil');
    expect(perfil?.canActivate).toContain(authGuard);
    expect(typeof perfil?.loadComponent).toBe('function');
  });

  it('debería proteger la ruta profile con authGuard', () => {
    const profile = route('profile');
    expect(profile?.title).toBe('KEFEX — My profile');
    expect(profile?.canActivate).toContain(authGuard);
    expect(typeof profile?.loadComponent).toBe('function');
  });

  it('debería proteger la ruta admin con adminGuard', () => {
    const admin = route('admin');
    expect(admin?.title).toBe('KEFEX — Administración');
    expect(admin?.canActivate).toContain(adminGuard);
    expect(typeof admin?.loadComponent).toBe('function');
  });

  it('debería definir la ruta de tienda sin guardia', () => {
    const tienda = route('tienda');
    expect(tienda?.title).toBe('KEFEX — Tienda');
    expect(typeof tienda?.loadComponent).toBe('function');
    expect(tienda?.canActivate).toBeUndefined();
  });

  it('debería proteger la ruta carrito con authGuard', () => {
    const carrito = route('carrito');
    expect(carrito?.title).toBe('KEFEX — Carrito');
    expect(carrito?.canActivate).toContain(authGuard);
    expect(typeof carrito?.loadComponent).toBe('function');
  });

  it('debería proteger la ruta favoritos con authGuard', () => {
    const favoritos = route('favoritos');
    expect(favoritos?.title).toBe('KEFEX — Favoritos');
    expect(favoritos?.canActivate).toContain(authGuard);
    expect(typeof favoritos?.loadComponent).toBe('function');
  });

  it('debería redirigir las rutas desconocidas a la página principal', () => {
    expect(routes[routes.length - 1]).toMatchObject({
      path: '**',
      redirectTo: '',
    });
  });

  it('debería tener definidas todas las rutas esperadas', () => {
    const expectedPaths = [
      '', 'explorar', 'explorer', 'home', 'foro', 'login', 'registro',
      'recuperar-contraseña', 'perfil', 'profile', 'admin', 'tienda',
      'carrito', 'favoritos', '**',
    ];

    expect(routes.map((item) => item.path)).toEqual(expectedPaths);
  });

  it('debería cargar el componente de inicio', async () => {
    const component = await route('')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de explorar', async () => {
    const component = await route('explorar')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de explorer', async () => {
    const component = await route('explorer')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente del foro', async () => {
    const component = await route('foro')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de inicio de sesión', async () => {
    const component = await route('login')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de registro', async () => {
    const component = await route('registro')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de recuperación de contraseña', async () => {
    const component = await route('recuperar-contraseña')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de perfil', async () => {
    const component = await route('perfil')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente alternativo de perfil', async () => {
    const component = await route('profile')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de administración', async () => {
    const component = await route('admin')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de tienda', async () => {
    const component = await route('tienda')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente del carrito', async () => {
    const component = await route('carrito')?.loadComponent?.();
    expect(component).toBeTruthy();
  });

  it('debería cargar el componente de favoritos', async () => {
    const component = await route('favoritos')?.loadComponent?.();
    expect(component).toBeTruthy();
  });
});
