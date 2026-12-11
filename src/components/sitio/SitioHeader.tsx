'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { routes } from '../../constants/routes';
import { cursoInicioPath } from '../../lib/cursoPaths';
import { resolveAppNavSlug } from '../../lib/cursoAppNav';
import {
  isSitioDarkSurface,
  isSitioNavActive,
  SITIO_NAV_ITEMS,
} from '../../constants/sitioNav';

export default function SitioHeader() {
  const auth = useAuth();
  const pathname = usePathname() || '/';
  const [scrolled, setScrolled] = useState(false);

  const lightFg = isSitioDarkSurface(pathname);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const practicaHref = cursoInicioPath(resolveAppNavSlug(auth.user));
  const sessionHref = auth.user ? practicaHref : routes.user.login;
  const sessionLabel = auth.user ? 'Ir a mi práctica' : 'Iniciar sesión';

  const shellBg = scrolled
    ? lightFg
      ? 'bg-palette-ink/90 backdrop-blur-md'
      : 'bg-palette-cream/90 backdrop-blur-md'
    : 'bg-transparent';

  const brand = lightFg ? 'text-white' : 'text-palette-ink';
  const linkIdle = lightFg ? 'text-white/75 hover:text-white' : 'text-black/65 hover:text-black';
  const linkActive = lightFg ? 'font-semibold text-white' : 'font-semibold text-palette-ink';
  const sessionBtn = lightFg
    ? 'border-white/35 text-white hover:bg-white/10'
    : 'border-black/20 text-palette-ink hover:bg-black/[0.04]';

  return (
    <header className={`fixed inset-x-0 top-0 z-[270] m-0 block w-full p-0 transition-colors ${shellBg}`}>
      <div className="grid h-16 w-full grid-cols-[1fr_auto] items-center gap-3 px-5 md:grid-cols-[1fr_auto_1fr] md:gap-4 md:px-6 lg:px-8">
        {/* Logo izquierda */}
        <Link
          href={routes.navegation.index}
          className={`justify-self-start font-montserrat text-sm font-semibold uppercase tracking-[0.18em] transition hover:opacity-80 md:text-base ${brand}`}
        >
          MMOVE
        </Link>

        {/* Nav centro — solo desktop */}
        <nav
          className="hidden items-center justify-center gap-1 md:flex"
          aria-label="Sitio"
        >
          {SITIO_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex min-h-[44px] items-center rounded-xl px-3 font-montserrat text-sm transition ${
                isSitioNavActive(pathname, item.href) ? linkActive : linkIdle
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Login derecha — desktop y mobile */}
        <Link
          href={sessionHref}
          className={`justify-self-end inline-flex min-h-[44px] items-center rounded-full border px-3.5 font-montserrat text-sm font-medium transition sm:px-4 ${sessionBtn}`}
        >
          {sessionLabel}
        </Link>
      </div>
    </header>
  );
}
