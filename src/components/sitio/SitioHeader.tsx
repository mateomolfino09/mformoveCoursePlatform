'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../../hooks/useAuth';
import { routes } from '../../constants/routes';
import { cursoInicioPath } from '../../lib/cursoPaths';
import { resolveAppNavSlug } from '../../lib/cursoAppNav';

export type SitioNavItem = {
  label: string;
  href: string;
};

const DEFAULT_NAV: SitioNavItem[] = [
  { label: 'Eventos', href: routes.navegation.eventos },
  { label: 'Cuerpo Autónomo', href: '/cuerpo-autonomo' },
  { label: 'Mentoría', href: routes.navegation.mentoria },
  { label: 'Nosotros', href: routes.navegation.about },
];

type Props = {
  navItems?: SitioNavItem[];
};

export default function SitioHeader({ navItems = DEFAULT_NAV }: Props) {
  const auth = useAuth();
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  /** Texto claro sobre video/landings oscuras; tinta sobre cream. */
  const lightFg =
    pathname === '/' ||
    pathname === '/cuerpo-autonomo' ||
    pathname.startsWith('/cuerpo-autonomo/empezar') ||
    pathname === '/mentoria' ||
    pathname.startsWith('/mentoria/empezar') ||
    pathname.startsWith('/mentoria/completar-pago') ||
    pathname.startsWith('/mentoria/exito') ||
    pathname === '/mentorship' ||
    pathname.startsWith('/mentorship/');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const practicaHref = cursoInicioPath(resolveAppNavSlug(auth.user));
  const sessionHref = auth.user ? practicaHref : routes.user.login;
  const sessionLabel = auth.user ? 'Ir a mi práctica' : 'Iniciar sesión';

  const isActive = (href: string) =>
    href === '/'
      ? pathname === '/'
      : pathname === href || pathname.startsWith(`${href}/`);

  const shellBg = (() => {
    if (open) {
      return lightFg ? 'bg-palette-ink/95 backdrop-blur-md' : 'bg-palette-cream/95 backdrop-blur-md';
    }
    if (scrolled) {
      return lightFg ? 'bg-palette-ink/90 backdrop-blur-md' : 'bg-palette-cream/90 backdrop-blur-md';
    }
    return 'bg-transparent';
  })();

  const brand = lightFg ? 'text-white' : 'text-palette-ink';
  const linkIdle = lightFg ? 'text-white/75 hover:text-white' : 'text-black/65 hover:text-black';
  const linkActive = lightFg ? 'font-semibold text-white' : 'font-semibold text-palette-ink';
  const sessionBtn = lightFg
    ? 'border-white/35 text-white hover:bg-white/10'
    : 'border-black/20 text-palette-ink hover:bg-black/[0.04]';
  const mobilePanel = lightFg
    ? 'border-white/10 bg-palette-ink/95'
    : 'border-black/10 bg-palette-cream/95';

  return (
    <header className={`fixed inset-x-0 top-0 z-[270] transition-colors ${shellBg}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <Link
          href={routes.navegation.index}
          className={`font-montserrat text-sm font-semibold uppercase tracking-[0.18em] transition hover:opacity-80 md:text-base ${brand}`}
        >
          MMOVE
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Sitio">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex min-h-[44px] items-center rounded-xl px-3 font-montserrat text-sm transition ${
                isActive(item.href) ? linkActive : linkIdle
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href={sessionHref}
            className={`hidden min-h-[44px] items-center rounded-full border px-4 font-montserrat text-sm font-medium transition md:inline-flex ${sessionBtn}`}
          >
            {sessionLabel}
          </Link>

          <button
            type="button"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl md:hidden ${brand}`}
            aria-expanded={open}
            aria-controls="sitio-mobile-nav"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <XMarkIcon className="h-6 w-6" aria-hidden />
            ) : (
              <Bars3Icon className="h-6 w-6" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="sitio-mobile-nav"
          className={`border-t px-4 py-3 backdrop-blur-md md:hidden ${mobilePanel}`}
        >
          <nav className="flex flex-col gap-1" aria-label="Sitio móvil">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-[44px] items-center rounded-xl px-3 font-montserrat text-base ${
                  isActive(item.href) ? linkActive : linkIdle
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={sessionHref}
              className={`mt-2 inline-flex min-h-[44px] items-center justify-center rounded-full border px-4 font-montserrat text-sm font-medium ${sessionBtn}`}
            >
              {sessionLabel}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
