'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpenIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  HomeIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../../../hooks/useAuth';
import { routes } from '../../../constants/routes';
import state from '../../../valtio';
import {
  activeCursoAppNavId,
  buildCursoAppNavItems,
  cursoAppDisplayName,
  resolveCursoAppTheme,
  type CursoAppNavId,
  type CursoAppNavTheme,
} from '../../../lib/cursoAppNav';

const ICONS: Record<CursoAppNavId, typeof HomeIcon> = {
  inicio: HomeIcon,
  practica: BookOpenIcon,
  progreso: ChartBarIcon,
  comunidad: ChatBubbleLeftRightIcon,
};

/** Ancho del rail: debe coincidir con el offset del header (`md:pl-[13.5rem]`). */
export const CURSO_APP_NAV_WIDTH_CLASS = 'md:pl-[13.5rem]';

type Props = {
  slug: string;
  children: ReactNode;
  /** Durante la evaluación activa, ocultar el dock móvil para no tapar CTAs. */
  hideMobileDock?: boolean;
  programName?: string;
  /** Forzar tema; por defecto se infiere de la ruta. */
  theme?: CursoAppNavTheme;
};

export default function CursoAppShell({
  slug,
  children,
  hideMobileDock = false,
  programName,
  theme: themeProp,
}: Props) {
  const pathname = usePathname() || '';
  const auth = useAuth();
  const [hash, setHash] = useState('');
  const items = buildCursoAppNavItems(slug);
  const activeId = activeCursoAppNavId(pathname, hash);
  const title = programName || cursoAppDisplayName(slug);
  const theme = themeProp || resolveCursoAppTheme(pathname);
  const dark = theme === 'dark';
  const initial =
    (auth.user?.name || auth.user?.email || 'M').trim().charAt(0).toUpperCase() || 'M';

  useEffect(() => {
    const sync = () => setHash(typeof window !== 'undefined' ? window.location.hash : '');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [pathname]);

  useEffect(() => {
    state.cursoAppNavActive = true;
    state.cursoAppNavTheme = theme;
    return () => {
      state.cursoAppNavActive = false;
      state.cursoAppNavTheme = 'light';
    };
  }, [theme]);

  // Sin borde: el header se empalma al mismo color y no debe verse un separador.
  const asideClass = dark ? 'bg-palette-ink' : 'bg-white';
  const brandClass = dark ? 'text-white' : 'text-black';
  const linkIdle = dark
    ? 'font-medium text-white/65 hover:bg-white/[0.06] hover:text-white'
    : 'font-medium text-black/70 hover:bg-black/[0.04] hover:text-black';
  const linkActive = dark
    ? 'bg-white/[0.1] font-semibold text-white'
    : 'bg-black/[0.06] font-semibold text-black';
  const iconClass = dark ? 'text-white' : 'text-black';
  const avatarClass = dark
    ? 'border-white/25 bg-white/10 text-white'
    : 'border-black/20 bg-white text-black';
  const dockShell = dark
    ? 'border-white/15 bg-palette-ink/95 shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
    : 'border-black/10 bg-white/95 shadow-[0_8px_32px_rgba(0,0,0,0.12)]';
  const dockActive = dark ? 'bg-white/[0.1]' : 'bg-black/[0.06]';
  const dockLabelIdle = dark ? 'font-medium text-white/65' : 'font-medium text-black/65';
  const dockLabelActive = dark ? 'font-semibold text-white' : 'font-semibold text-black';

  return (
    <div className="relative min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-[260] hidden w-[13.5rem] flex-col md:flex ${asideClass}`}
        aria-label={`Navegación de ${title}`}
      >
        {/* Misma altura/padding que el header (h-16 + py-3) para alinear MMOVE con Mentoría */}
        <div className="flex h-16 shrink-0 items-center px-4 md:px-5">
          <Link
            href={routes.navegation.index}
            className={`font-montserrat text-sm font-semibold uppercase tracking-[0.15em] transition hover:opacity-80 md:text-xl md:tracking-[0.2em] ${brandClass}`}
          >
            MMOVE
          </Link>
        </div>

        <div className="flex flex-1 flex-col px-3 pb-4 pt-1">
          <p
            className={`mb-3 px-3 font-montserrat text-[11px] font-semibold uppercase tracking-[0.16em] ${
              dark ? 'text-white/45' : 'text-black/45'
            }`}
          >
            {title}
          </p>

          <nav className="flex flex-1 flex-col gap-1">
            {items.map((item) => {
              const Icon = ICONS[item.id];
              const active = activeId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-montserrat text-[14px] transition ${
                    active ? linkActive : linkIdle
                  }`}
                >
                  <Icon className={`h-5 w-5 shrink-0 ${iconClass}`} aria-hidden />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/cuenta"
            className={`mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
              dark ? 'hover:bg-white/[0.06]' : 'hover:bg-black/[0.04]'
            }`}
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-semibold ${avatarClass}`}
            >
              {initial}
            </span>
            <span className={`truncate font-montserrat text-[13px] font-medium ${brandClass}`}>
              {auth.user?.name?.split(' ')[0] || 'Cuenta'}
            </span>
          </Link>
        </div>
      </aside>

      <div className={CURSO_APP_NAV_WIDTH_CLASS}>
        <div className={hideMobileDock ? undefined : 'pb-24 md:pb-0'}>{children}</div>
      </div>

      {!hideMobileDock ? (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
          aria-label={`Navegación de ${title}`}
        >
          <div
            className={`mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-[1.35rem] border px-2 py-2 backdrop-blur-md ${dockShell}`}
          >
            {items.map((item) => {
              const Icon = ICONS[item.id];
              const active = activeId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 ${
                    active ? dockActive : ''
                  }`}
                >
                  <Icon className={`h-5 w-5 ${iconClass}`} aria-hidden />
                  <span
                    className={`max-w-full truncate font-montserrat text-[10px] tracking-wide ${
                      active ? dockLabelActive : dockLabelIdle
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
