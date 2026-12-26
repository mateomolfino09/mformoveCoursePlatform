/**
 * Rutas del espacio del alumno en la Escuela.
 * El slug del producto educativo no forma parte del prefijo: la Escuela es el contenedor.
 * /escuela es la landing comercial; el alumno entra por /escuela/inicio.
 */

export function escuelaHomePath(): string {
  return '/escuela/inicio';
}

export function escuelaEntrenarPath(): string {
  return '/escuela/entrenar';
}

export function isEscuelaLandingPath(pathname: string): boolean {
  return (
    pathname === '/escuela' ||
    pathname === '/escuela/empezar' ||
    pathname.startsWith('/escuela/empezar/') ||
    pathname === '/escuela-online' ||
    pathname.startsWith('/escuela-online/')
  );
}

export function isEscuelaPath(pathname: string): boolean {
  if (isEscuelaLandingPath(pathname)) return false;
  return pathname === '/escuela/inicio' || pathname.startsWith('/escuela/');
}

export function escuelaOnlinePath(): string {
  return '/escuela';
}

export function escuelaOnlineEmpezarPath(): string {
  return '/escuela/empezar';
}

export function isEscuelaOnlinePath(pathname: string): boolean {
  return isEscuelaLandingPath(pathname);
}

export function isEscuelaClasePath(pathname: string): boolean {
  return /^\/escuela\/aprender\/[^/]+\/clase\/[^/]+/.test(pathname);
}

export function isEscuelaEntrenarClasePath(pathname: string): boolean {
  return /^\/escuela\/entrenar\/clase\/[^/]+/.test(pathname);
}

export function isEscuelaPlayerPath(pathname: string): boolean {
  return isEscuelaClasePath(pathname) || isEscuelaEntrenarClasePath(pathname);
}

export function escuelaEntrenarOnboardingPath(): string {
  return '/escuela/entrenar';
}

export function escuelaEntrenarClasePath(classId: string, preview = false): string {
  const base = `/escuela/entrenar/clase/${encodeURIComponent(classId)}`;
  return preview ? `${base}?preview=1` : base;
}

export function escuelaProgresoPath(): string {
  return '/escuela/progreso';
}

export function escuelaAprenderPath(): string {
  return '/escuela/aprender';
}

export function escuelaEncuentrosPath(): string {
  return '/escuela/encuentros';
}

export function escuelaAprenderProductoPath(slug: string): string {
  const s = slug.trim().replace(/^\/+|\/+$/g, '');
  return `/escuela/aprender/${encodeURIComponent(s)}`;
}

export function escuelaAprenderClasePath(
  slug: string,
  classId: string,
  moduloIndex?: number
): string {
  const base = `${escuelaAprenderProductoPath(slug)}/clase/${encodeURIComponent(classId)}`;
  if (moduloIndex == null) return base;
  return `${base}?modulo=${moduloIndex}`;
}
