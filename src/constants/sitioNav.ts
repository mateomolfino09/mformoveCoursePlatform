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
 * Orden y labels de marca. Método abre la landing pública de la Escuela.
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
    href: routes.navegation.membership.escuelaOnline,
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
  if (href === routes.navegation.membership.escuelaOnline) {
    return (
      pathname === '/escuela' ||
      pathname === '/escuela/empezar' ||
      pathname.startsWith('/escuela/empezar/') ||
      pathname === '/escuela-online' ||
      pathname.startsWith('/escuela-online/')
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * true = header con texto claro (superficie oscura debajo).
 * false = texto tinta (cream/claro). Por defecto false: mejor ilegible
 * blanco-sobre-cream que al revés.
 *
 * Oscuras: home, manifiesto, listado/ficha de eventos (hero ink), auth.
 * Claras: mentoría, CA landing/checkout, legales, contacto, etc.
 */
export function isSitioDarkSurface(pathname: string) {
  const curso = parseCursoPublicPath(pathname);
  if (curso && (curso.subpath === 'landing' || curso.subpath === 'empezar')) {
    return false;
  }

  if (
    pathname === '/escuela' ||
    pathname === '/escuela/empezar' ||
    pathname.startsWith('/escuela/empezar/') ||
    pathname === '/escuela-online' ||
    pathname.startsWith('/escuela-online/')
  ) {
    return false;
  }

  // Mentoría (landing, empezar, consulta, pago, éxito): cream.
  if (
    pathname === '/mentoria' ||
    pathname === '/mentorship' ||
    pathname.startsWith('/mentoria/') ||
    pathname.startsWith('/mentorship/')
  ) {
    return false;
  }

  // Eventos success / cream checkouts.
  if (
    pathname.includes('/success') ||
    pathname.includes('/exito') ||
    pathname.includes('/pago-exitoso') ||
    pathname.includes('/success-payment')
  ) {
    return false;
  }

  if (
    pathname === '/' ||
    pathname === '/nosotros' ||
    pathname === '/about' ||
    pathname === '/eventos' ||
    pathname === '/events' ||
    pathname.startsWith('/eventos/') ||
    pathname.startsWith('/events/') ||
    pathname.startsWith('/iniciar-sesion') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/registro') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/olvide-contrasena') ||
    pathname.startsWith('/forget') ||
    pathname.startsWith('/restablecer') ||
    pathname.startsWith('/reset')
  ) {
    return true;
  }

  // Cualquier otra ruta del sitio: asumir claro (texto tinta).
  return false;
}
