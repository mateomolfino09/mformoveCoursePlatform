/**
 * Rutas públicas de landings y contenido de cursos (sin prefijo /curso).
 * Los slugs no deben coincidir con segmentos reservados del sitio.
 */

import { CUERPO_AUTONOMO_COURSE_SLUG } from '../constants/mentorshipCuerpoAutonomoDiscount';
import {
  escuelaAprenderClasePath,
  escuelaAprenderProductoPath,
  escuelaEncuentrosPath,
  escuelaEntrenarOnboardingPath,
  escuelaEntrenarPath,
  escuelaHomePath,
  escuelaProgresoPath,
} from './escuelaPaths';

const RESERVED_FIRST_SEGMENTS = new Set([
  'admin',
  'api',
  'biblioteca',
  'bio',
  'bitacora',
  'categoria-clases',
  'clases',
  'clases-gratis',
  'contacto',
  'cuenta',
  'dev',
  'documents',
  'elegir-plan',
  'escuela',
  'escuela-online',
  'eventos',
  'horario-clases',
  'incorporacion',
  'inicio',
  'iniciar-sesion',
  'library',
  'membership',
  'mentoria',
  'mentorship',
  'move-crew',
  'nosotros',
  'onboarding',
  'olvide-contrasena',
  'pago',
  'pago-unico-exito',
  'privacidad',
  'preguntas-frecuentes',
  'productos',
  'registro',
  'restablecer',
  'restablecer-correo',
  'ruta-semanal',
  'terminos',
  'test-email-templates',
  'ui-showcase',
  'verificar-correo',
  'weekly-path',
  '_next',
  'favicon.ico',
])

function isCuerpoAutonomo(slug: string): boolean {
  return normalizeSlug(slug).toLowerCase() === CUERPO_AUTONOMO_COURSE_SLUG;
}

export function isReservedCursoSegment(slug: string): boolean {
  return RESERVED_FIRST_SEGMENTS.has(normalizeSlug(slug).toLowerCase());
}

function normalizeSlug(slug: string): string {
  return slug.trim().replace(/^\/+|\/+$/g, '')
}

export function cursoLandingPath(slug: string): string {
  const s = normalizeSlug(slug)
  return `/${encodeURIComponent(s)}`
}

export function cursoEmpezarPath(slug: string): string {
  return `${cursoLandingPath(slug)}/empezar`
}

/** Home del alumno. En Cuerpo Autónomo el inicio vive en la Escuela. */
export function cursoInicioPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaHomePath()
  return `${cursoLandingPath(slug)}/inicio`
}

export function cursoContenidoPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaAprenderProductoPath(CUERPO_AUTONOMO_COURSE_SLUG)
  return `${cursoLandingPath(slug)}/contenido`
}

export function cursoProgresoPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaProgresoPath()
  return `${cursoLandingPath(slug)}/progreso`
}

export function cursoComunidadPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaEncuentrosPath()
  return `${cursoLandingPath(slug)}/comunidad`
}

export function cursoEvaluacionPath(slug: string, moment?: string, sequence?: number): string {
  const base = isCuerpoAutonomo(slug)
    ? '/escuela/evaluacion'
    : `${cursoLandingPath(slug)}/evaluacion`
  if (!moment) return base
  const params = new URLSearchParams({ moment })
  if (sequence != null) params.set('sequence', String(sequence))
  return `${base}?${params.toString()}`
}

/** Entrenamiento del alumno. El progreso físico vive en la Escuela, no en el producto. */
export function cursoEntrenamientoPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaEntrenarPath()
  return `${cursoLandingPath(slug)}/entrenamiento`
}

export function cursoOnboardingPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaEntrenarOnboardingPath()
  return `${cursoLandingPath(slug)}/entrenamiento/onboarding`
}

/** Progreso físico. En la Escuela es /escuela/progreso; en otros cursos sigue en /mi-cuerpo. */
export function cursoCuerpoPath(slug: string): string {
  if (isCuerpoAutonomo(slug)) return escuelaProgresoPath()
  return `${cursoLandingPath(slug)}/mi-cuerpo`
}

export function cursoBibliotecaPath(slug: string): string {
  return `${cursoLandingPath(slug)}/biblioteca`
}

export function cursoRecursoPath(slug: string, recursoId: string): string {
  return `${cursoBibliotecaPath(slug)}/recurso/${encodeURIComponent(recursoId)}`
}

export function cursoClasePath(slug: string, classId: string, moduloIndex?: number): string {
  if (isCuerpoAutonomo(slug)) {
    return escuelaAprenderClasePath(CUERPO_AUTONOMO_COURSE_SLUG, classId, moduloIndex)
  }
  const base = `${cursoContenidoPath(slug)}/clase/${encodeURIComponent(classId)}`
  if (moduloIndex == null) return base
  return `${base}?modulo=${moduloIndex}`
}

export type CursoPublicPath = {
  slug: string
  subpath:
    | 'landing'
    | 'empezar'
    | 'inicio'
    | 'contenido'
    | 'clase'
    | 'biblioteca'
    | 'evaluacion'
    | 'progreso'
    | 'comunidad'
    | 'desbloquea'
}

/** true si la URL corresponde a landing, checkout o hub de un curso */
export function parseCursoPublicPath(pathname: string): CursoPublicPath | null {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return null

  const [first, ...rest] = parts
  const slug = decodeURIComponent(first)
  if (!slug || RESERVED_FIRST_SEGMENTS.has(slug.toLowerCase())) return null

  if (rest.length === 0) return { slug, subpath: 'landing' }
  if (rest.length === 1 && rest[0] === 'empezar') return { slug, subpath: 'empezar' }
  if (rest.length === 1 && rest[0] === 'inicio') return { slug, subpath: 'inicio' }
  if (rest.length === 1 && rest[0] === 'contenido') return { slug, subpath: 'contenido' }
  if (rest.length === 1 && rest[0] === 'evaluacion') return { slug, subpath: 'evaluacion' }
  if (rest.length === 1 && rest[0] === 'progreso') return { slug, subpath: 'progreso' }
  if (rest.length === 1 && rest[0] === 'comunidad') return { slug, subpath: 'comunidad' }
  if (rest[0] === 'biblioteca') return { slug, subpath: 'biblioteca' }
  if (rest[0] === 'desbloquea') return { slug, subpath: 'desbloquea' }
  if (rest.length === 3 && rest[0] === 'contenido' && rest[1] === 'clase' && rest[2]) {
    return { slug, subpath: 'clase' }
  }

  return null
}

export function isCursoPublicPath(pathname: string): boolean {
  return parseCursoPublicPath(pathname) !== null
}
