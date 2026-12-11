import { parseCursoPublicPath } from '../lib/cursoPaths';
import { routes } from './routes';

export type SitioNavItem = {
  id: 'nosotros' | 'curso' | 'eventos' | 'mentoria';
  /** Nombre corto de marca en header, dock y footer. */
  label: string;
  href: string;
};

/**
 * Navegación pública del sitio.
 * Orden y labels de marca; las URLs no cambian.
 */
export const SITIO_NAV_ITEMS: SitioNavItem[] = [
  {
    id: 'nosotros',
    label: 'Manifiesto',
    href: routes.navegation.about,
  },
  {
    id: 'curso',
    label: 'Método',
    href: '/cuerpo-autonomo',
  },
  {
    id: 'eventos',
    label: 'Encuentros',
    href: routes.navegation.eventos,
  },
  {
    id: 'mentoria',
    label: 'Mentoría',
    href: routes.navegation.mentoria,
  },
];

export function isSitioNavActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * true = header/dock con texto claro (fondo oscuro debajo).
 * false = texto tinta (fondos cream/claros: venta CA, etc.).
 *
 * Landing/checkout de curso van en cream (CourseHero / empezar) → no oscuros.
 * Manifiesto (/nosotros) es oscuro como la home.
 */
export function isSitioDarkSurface(pathname: string) {
  const curso = parseCursoPublicPath(pathname);
  if (curso && (curso.subpath === 'landing' || curso.subpath === 'empezar')) {
    return false;
  }

  return (
    pathname === '/' ||
    pathname === '/nosotros' ||
    pathname === '/about' ||
    pathname === '/eventos' ||
    pathname.startsWith('/eventos/') ||
    pathname === '/events' ||
    pathname.startsWith('/events/') ||
    pathname === '/mentoria' ||
    pathname.startsWith('/mentoria/empezar') ||
    pathname.startsWith('/mentoria/completar-pago') ||
    pathname.startsWith('/mentoria/exito') ||
    pathname === '/mentorship' ||
    pathname.startsWith('/mentorship/') ||
    pathname.startsWith('/iniciar-sesion') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/registro') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/olvide-contrasena') ||
    pathname.startsWith('/forget') ||
    pathname.startsWith('/restablecer') ||
    pathname.startsWith('/reset')
  );
}
