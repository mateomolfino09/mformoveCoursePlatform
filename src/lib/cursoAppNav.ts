import {
  cursoBibliotecaPath,
  cursoContenidoPath,
  cursoLandingPath,
  cursoProgresoPath,
  parseCursoPublicPath,
} from './cursoPaths';

export type CursoAppNavId = 'inicio' | 'practica' | 'progreso' | 'comunidad';
export type CursoAppNavTheme = 'light' | 'dark';

export type CursoAppNavItem = {
  id: CursoAppNavId;
  label: string;
  href: string;
};

/** Preferí Cuerpo Autónomo si el alumno lo tiene; si no, el primer curso con slug. */
export function resolvePreferredCursoSlug(user: any): string | null {
  const entries = user?.cursosAdquiridos || [];
  let fallback: string | null = null;
  for (const entry of entries) {
    const product = entry?.productoId;
    const slug =
      (typeof product === 'object' && product?.cursoConfig?.slug) ||
      entry?.slug ||
      null;
    if (!slug || typeof slug !== 'string') continue;
    if (slug === 'cuerpo-autonomo') return slug;
    if (!fallback) fallback = slug;
  }
  return fallback;
}

/** Rutas del programa donde vive el ecosistema de navegación. */
export function isCursoAppSurface(pathname: string, slug?: string | null): boolean {
  const parsed = parseCursoPublicPath(pathname);
  if (!parsed) return false;
  if (slug && parsed.slug !== slug) return false;
  return (
    parsed.subpath === 'landing' ||
    parsed.subpath === 'empezar' ||
    parsed.subpath === 'contenido' ||
    parsed.subpath === 'progreso' ||
    parsed.subpath === 'evaluacion' ||
    parsed.subpath === 'biblioteca'
  );
}

export function resolveCursoAppTheme(pathname: string): CursoAppNavTheme {
  const parsed = parseCursoPublicPath(pathname);
  if (
    parsed?.subpath === 'landing' ||
    parsed?.subpath === 'empezar' ||
    parsed?.subpath === 'contenido' ||
    parsed?.subpath === 'clase'
  ) {
    return 'dark';
  }
  return 'light';
}

export function buildCursoAppNavItems(slug: string): CursoAppNavItem[] {
  const contenido = cursoContenidoPath(slug);
  return [
    { id: 'inicio', label: 'Inicio', href: cursoLandingPath(slug) },
    { id: 'practica', label: 'Práctica', href: contenido },
    { id: 'progreso', label: 'Progreso', href: cursoProgresoPath(slug) },
    { id: 'comunidad', label: 'Comunidad', href: `${contenido}#comunidad` },
  ];
}

export function activeCursoAppNavId(pathname: string, hash = ''): CursoAppNavId | null {
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) return null;
  const parsed = parseCursoPublicPath(pathname);
  if (!parsed) return null;
  if (parsed.subpath === 'landing' || parsed.subpath === 'empezar') return 'inicio';
  if (parsed.subpath === 'progreso' || parsed.subpath === 'evaluacion') return 'progreso';
  if (parsed.subpath === 'biblioteca' || parsed.subpath === 'clase') return 'practica';
  if (parsed.subpath === 'contenido') {
    if (hash === '#comunidad' || hash === 'comunidad') return 'comunidad';
    return 'practica';
  }
  return null;
}

export function cursoAppDisplayName(slug: string, fallback = 'Programa') {
  if (slug === 'cuerpo-autonomo') return 'Cuerpo Autónomo';
  return fallback;
}

/** Alias útil si algún caller aún apunta a biblioteca como práctica. */
export function cursoAppPracticePath(slug: string) {
  return cursoContenidoPath(slug) || cursoBibliotecaPath(slug);
}
