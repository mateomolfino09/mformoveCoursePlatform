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
import state from '../../valtio';

export default function SitioHeader() {
  const auth = useAuth();
  const pathname = usePathname() || '/';
  const [scrolled, setScrolled] = useState(false);

  const lightFg = isSitioDarkSurface(pathname);

  useEffect(() => {
    setScrolled(false);

    const syncScrolled = (y: number) => setScrolled(y > 8);

    const onWindowScroll = () => syncScrolled(window.scrollY);
    const onCourseScroll = (event: Event) => {
      const detail = (event as CustomEvent<{ scrollTop?: number }>).detail;
      syncScrolled(detail?.scrollTop ?? 0);
    };

    onWindowScroll();
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    // Curso y mentoría scrollean un contenedor interno, no window.
    window.addEventListener('course-scroll', onCourseScroll);
    return () => {
      window.removeEventListener('scroll', onWindowScroll);
      window.removeEventListener('course-scroll', onCourseScroll);
    };
  }, [pathname]);

  const practicaHref = cursoInicioPath(resolveAppNavSlug(auth.user));
  const sessionBtn = lightFg
    ? 'border-white/35 text-white hover:bg-white/10'
    : 'border-black/20 text-palette-ink hover:bg-black/[0.04]';
  const sessionClass = `inline-flex h-8 items-center rounded-full border px-3 font-montserrat text-[12px] font-medium tracking-wide transition sm:px-3.5 ${sessionBtn}`;
  const profileInitial =
    (auth.user?.name || auth.user?.email || 'M').trim().charAt(0).toUpperCase() || 'M';
  const profileClass = `inline-flex h-8 w-8 items-center justify-center rounded-full border font-montserrat text-[12px] font-semibold transition ${sessionBtn}`;

  const openLoginModal = () => {
    state.authModalMode = 'login';
    state.loginForm = true;
  };

  const shellBg = scrolled
    ? lightFg
      ? 'border-b border-white/10 bg-palette-ink/85 backdrop-blur-md'
      : 'border-b border-black/5 bg-palette-cream/90 backdrop-blur-md'
    : 'border-b border-transparent bg-transparent';

  const brand = lightFg ? 'text-white' : 'text-palette-ink';
  const linkIdle = lightFg ? 'text-white/75 hover:text-white' : 'text-black/65 hover:text-black';
  const linkActive = lightFg ? 'font-semibold text-white' : 'font-semibold text-palette-ink';

  return (
    <header className={`fixed inset-x-0 top-0 z-[270] m-0 block w-full p-0 transition-[background-color,backdrop-filter,border-color] duration-200 ${shellBg}`}>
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

        {/* Sesión derecha — login en modal; logueado va a la práctica y al perfil */}
        {auth.user ? (
          <div className="flex items-center justify-self-end gap-2">
            <Link href={practicaHref} className={sessionClass}>
              Ir a mi práctica
            </Link>
            <Link
              href={routes.user.perfil}
              aria-label="Mi perfil"
              title="Mi perfil"
              className={profileClass}
            >
              {profileInitial}
            </Link>
          </div>
        ) : (
          <button type="button" onClick={openLoginModal} className={`justify-self-end ${sessionClass}`}>
            Iniciar sesión
          </button>
        )}
      </div>
    </header>
  );
}
