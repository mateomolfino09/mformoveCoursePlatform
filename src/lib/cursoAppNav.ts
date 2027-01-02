import { CUERPO_AUTONOMO_COURSE_SLUG } from '../constants/mentorshipCuerpoAutonomoDiscount';
import { userBelongsToEscuelaClient } from './clientEscuelaAccess';
import {
  escuelaAprenderPath,
  escuelaEntrenarPath,
  isEscuelaPath,
  isEscuelaPlayerPath,
} from './escuelaPaths';
import { hasActiveMentorship } from './mentorshipUser';
import {
  cursoBibliotecaPath,
  cursoContenidoPath,
  cursoInicioPath,
  cursoLandingPath,
  cursoProgresoPath,
  parseCursoPublicPath,
} from './cursoPaths';
import { ESCUELA_NAV_LABELS } from '../constants/escuelaNavCopy';

export type CursoAppNavId =
  | 'inicio'
  | 'practica'
  | 'aprender'
  | 'entrenar'
  | 'progreso'
  | 'comunidad'
  | 'mentoria';
export type CursoAppNavTheme = 'light' | 'dark';

export type CursoAppNavGroup = 'program' | 'mentorship';

/** Ancho y padding del contenido en el área logueada (Inicio, Práctica, Progreso…). */
export const CURSO_APP_CONTENT_MAX = 'max-w-7xl';
export const CURSO_APP_CONTENT_PAD = 'px-3 sm:px-4 md:px-5';
export const CURSO_APP_CONTENT_CLASS = `mx-auto w-full ${CURSO_APP_CONTENT_MAX} ${CURSO_APP_CONTENT_PAD}`;


export type CursoAppNavItem = {
  id: CursoAppNavId;
  label: string;
  href: string;
  locked?: boolean;
  /** program = Cuerpo Autónomo; mentorship = apartado aparte. */
  group?: CursoAppNavGroup;
};

const DEFAULT_SLUG = CUERPO_AUTONOMO_COURSE_SLUG;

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
    if (slug === DEFAULT_SLUG) return slug;
    if (!fallback) fallback = slug;
  }
  return fallback;
}

/** Slug para el rail: preferido del usuario o Cuerpo Autónomo por defecto. */
export function resolveAppNavSlug(user: any): string {
  return resolvePreferredCursoSlug(user) || DEFAULT_SLUG;
}

export function userOwnsCursoSlug(user: any, slug: string): boolean {
  if (!user) return false;
  if (user.rol === 'Admin') return true;
  const target = (slug || '').trim().toLowerCase();
  if (!target) return false;
  const now = Date.now();
  return (user.cursosAdquiridos || []).some((entry: any) => {
    const status = entry?.status ?? 'active';
    if (status !== 'active') return false;
    if (entry?.expiresAt && new Date(entry.expiresAt).getTime() <= now) return false;
    const product = entry?.productoId;
    const entrySlug =
      (typeof product === 'object' && product?.cursoConfig?.slug) ||
      entry?.slug ||
      null;
    return typeof entrySlug === 'string' && entrySlug.toLowerCase() === target;
  });
}

export function cursoDesbloqueaPath(
  slug: string,
  seccion: 'practica' | 'progreso' | 'comunidad'
) {
  return `${cursoLandingPath(slug)}/desbloquea/${seccion}`;
}

/** Reproductor de clase: pantalla inmersiva, sin rail del programa. */
export function isCursoClassPracticePath(pathname: string): boolean {
  if (isEscuelaPlayerPath(pathname)) return true;
  return parseCursoPublicPath(pathname)?.subpath === 'clase';
}

/** Rutas del programa donde vive el ecosistema de navegación. */
export function isCursoAppSurface(pathname: string, slug?: string | null): boolean {
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) return true;
  if (pathname === '/mentoria/espacio' || pathname.startsWith('/mentoria/espacio/')) {
    return true;
  }
  if (isEscuelaPath(pathname)) return true;
  const parsed = parseCursoPublicPath(pathname);
  if (!parsed) return false;
  if (slug && parsed.slug !== slug) return false;
  return (
    parsed.subpath === 'inicio' ||
    parsed.subpath === 'contenido' ||
    parsed.subpath === 'progreso' ||
    parsed.subpath === 'comunidad' ||
    parsed.subpath === 'evaluacion' ||
    parsed.subpath === 'biblioteca' ||
    parsed.subpath === 'desbloquea' ||
    parsed.subpath === 'clase'
  );
}

export function resolveCursoAppTheme(pathname: string): CursoAppNavTheme {
  if (isEscuelaPath(pathname)) return 'dark';
  const parsed = parseCursoPublicPath(pathname);
  // Área Cuerpo Autónomo: mismo tema oscuro que Inicio (Inicio, Práctica, Progreso, Comunidad).
  if (
    parsed?.subpath === 'inicio' ||
    parsed?.subpath === 'contenido' ||
    parsed?.subpath === 'clase' ||
    parsed?.subpath === 'biblioteca' ||
    parsed?.subpath === 'progreso' ||
    parsed?.subpath === 'comunidad' ||
    parsed?.subpath === 'evaluacion' ||
    parsed?.subpath === 'desbloquea'
  ) {
    return 'dark';
  }
  if (pathname === '/mentoria/espacio' || pathname.startsWith('/mentoria/espacio/')) {
    return 'dark';
  }
  return 'light';
}

export function buildCursoAppNavItems(
  slug: string,
  opts?: {
    hasCourseAccess?: boolean;
    hasMentorshipAccess?: boolean;
    escuela?: boolean;
    entrenarCerrado?: boolean;
  }
): CursoAppNavItem[] {
  const hasCourse = Boolean(opts?.hasCourseAccess);
  const escuela = Boolean(opts?.escuela) || slug === DEFAULT_SLUG;
  const contenido = cursoContenidoPath(slug);
  const inicio = cursoInicioPath(slug);

  const programItems: CursoAppNavItem[] = escuela
    ? [
        { id: 'inicio', label: ESCUELA_NAV_LABELS.inicio, href: inicio, locked: false, group: 'program' },
        {
          id: 'aprender',
          label: ESCUELA_NAV_LABELS.aprender,
          href: hasCourse ? escuelaAprenderPath() : cursoDesbloqueaPath(slug, 'practica'),
          locked: !hasCourse,
          group: 'program',
        },
        {
          id: 'entrenar',
          label: ESCUELA_NAV_LABELS.entrenar,
          href: hasCourse ? escuelaEntrenarPath() : cursoDesbloqueaPath(slug, 'practica'),
          locked: !hasCourse || Boolean(opts?.entrenarCerrado),
          group: 'program',
        },
        {
          id: 'progreso',
          label: ESCUELA_NAV_LABELS.progreso,
          href: hasCourse ? cursoProgresoPath(slug) : cursoDesbloqueaPath(slug, 'progreso'),
          locked: !hasCourse,
          group: 'program',
        },
      ]
    : [
        { id: 'inicio', label: 'Inicio', href: inicio, locked: false, group: 'program' },
        {
          id: 'practica',
          label: 'Práctica',
          href: hasCourse ? contenido : cursoDesbloqueaPath(slug, 'practica'),
          locked: !hasCourse,
          group: 'program',
        },
        {
          id: 'progreso',
          label: 'Progreso',
          href: hasCourse ? cursoProgresoPath(slug) : cursoDesbloqueaPath(slug, 'progreso'),
          locked: !hasCourse,
          group: 'program',
        },
      ];

  return programItems;
}

export function splitCursoAppNavItems(items: CursoAppNavItem[]) {
  const program = items.filter((item) => (item.group || 'program') === 'program');
  const mentorship = items.filter((item) => item.group === 'mentorship');
  return { program, mentorship };
}

export function activeCursoAppNavId(pathname: string, _hash = ''): CursoAppNavId | null {
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) return null;
  if (pathname === '/mentoria/espacio' || pathname.startsWith('/mentoria/espacio/')) {
    return 'mentoria';
  }
  if (pathname === '/mentoria' || pathname.startsWith('/mentoria/')) {
    return 'mentoria';
  }
  if (pathname === '/escuela/inicio' || pathname.startsWith('/escuela/inicio/')) return 'inicio';
  if (pathname === '/escuela/entrenar' || pathname.startsWith('/escuela/entrenar/')) {
    return 'entrenar';
  }
  if (pathname === '/escuela/progreso' || pathname.startsWith('/escuela/progreso/')) {
    return 'progreso';
  }
  if (pathname === '/escuela/evaluacion' || pathname.startsWith('/escuela/evaluacion/')) {
    return 'progreso';
  }
  if (pathname === '/escuela/encuentros' || pathname.startsWith('/escuela/encuentros/')) {
    return 'comunidad';
  }
  if (isEscuelaPath(pathname)) return 'aprender';
  const parsed = parseCursoPublicPath(pathname);
  if (!parsed) return null;
  if (parsed.subpath === 'inicio') return 'inicio';
  if (parsed.subpath === 'progreso' || parsed.subpath === 'evaluacion') return 'progreso';
  if (parsed.subpath === 'comunidad') return 'comunidad';
  if (parsed.subpath === 'desbloquea') {
    const parts = pathname.split('/').filter(Boolean);
    const seccion = parts[parts.length - 1];
    if (seccion === 'practica') return 'practica';
    if (seccion === 'progreso') return 'progreso';
    if (seccion === 'comunidad') return 'comunidad';
  }
  if (
    parsed.subpath === 'biblioteca' ||
    parsed.subpath === 'clase' ||
    parsed.subpath === 'contenido'
  ) {
    return 'practica';
  }
  return null;
}

export function cursoAppDisplayName(slug: string, fallback = 'Programa') {
  if (slug === DEFAULT_SLUG) return 'Cuerpo Autónomo';
  return fallback;
}

export function cursoAppNavTitle(pathname: string, slug: string, programName?: string) {
  if (programName) return programName;
  if (isEscuelaPath(pathname)) return 'Escuela';
  return cursoAppDisplayName(slug);
}

/** Alias útil si algún caller aún apunta a biblioteca como práctica. */
export function cursoAppPracticePath(slug: string) {
  return cursoContenidoPath(slug) || cursoBibliotecaPath(slug);
}

export function resolveAppNavAccess(user: any, slug: string) {
  const ownsCourse = userOwnsCursoSlug(user, slug);
  const escuelaUnlock =
    (slug || '').trim().toLowerCase() === DEFAULT_SLUG && userBelongsToEscuelaClient(user);
  return {
    hasCourseAccess: ownsCourse || escuelaUnlock,
    hasMentorshipAccess: hasActiveMentorship(user),
  };
}
