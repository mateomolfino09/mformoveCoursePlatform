import {
  cursoBibliotecaPath,
  cursoContenidoPath,
  cursoProgresoPath,
  parseCursoPublicPath,
} from './cursoPaths';

export type CursoAppNavId = 'inicio' | 'practica' | 'progreso' | 'comunidad';

export type CursoAppNavItem = {
  id: CursoAppNavId;
  label: string;
  href: string;
};

/** Rutas cream del programa donde vive el ecosistema de navegación. */
export function isCursoAppSurface(pathname: string, slug?: string | null): boolean {
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) {
    return Boolean(slug);
  }
  const parsed = parseCursoPublicPath(pathname);
  if (!parsed) return false;
  if (slug && parsed.slug !== slug) return false;
  return (
    parsed.subpath === 'contenido' ||
    parsed.subpath === 'progreso' ||
    parsed.subpath === 'evaluacion' ||
    parsed.subpath === 'biblioteca'
  );
}

export function buildCursoAppNavItems(slug: string): CursoAppNavItem[] {
  const contenido = cursoContenidoPath(slug);
  return [
    { id: 'inicio', label: 'Inicio', href: contenido },
    { id: 'practica', label: 'Práctica', href: cursoBibliotecaPath(slug) },
    { id: 'progreso', label: 'Progreso', href: cursoProgresoPath(slug) },
    { id: 'comunidad', label: 'Comunidad', href: `${contenido}#comunidad` },
  ];
}

export function activeCursoAppNavId(pathname: string, hash = ''): CursoAppNavId | null {
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) return null;
  const parsed = parseCursoPublicPath(pathname);
  if (!parsed) return null;
  if (parsed.subpath === 'progreso' || parsed.subpath === 'evaluacion') return 'progreso';
  if (parsed.subpath === 'biblioteca' || parsed.subpath === 'clase') return 'practica';
  if (parsed.subpath === 'contenido') {
    if (hash === '#comunidad' || hash === 'comunidad') return 'comunidad';
    return 'inicio';
  }
  return null;
}

export function cursoAppDisplayName(slug: string, fallback = 'Programa') {
  if (slug === 'cuerpo-autonomo') return 'Cuerpo Autónomo';
  return fallback;
}
