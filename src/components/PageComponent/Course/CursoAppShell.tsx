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
import {
  activeCursoAppNavId,
  buildCursoAppNavItems,
  cursoAppDisplayName,
  type CursoAppNavId,
} from '../../../lib/cursoAppNav';

const ICONS: Record<CursoAppNavId, typeof HomeIcon> = {
  inicio: HomeIcon,
  practica: BookOpenIcon,
  progreso: ChartBarIcon,
  comunidad: ChatBubbleLeftRightIcon,
};

type Props = {
  slug: string;
  children: ReactNode;
  /** Durante la evaluación activa, ocultar el dock móvil para no tapar CTAs. */
  hideMobileDock?: boolean;
  programName?: string;
};

export default function CursoAppShell({
  slug,
  children,
  hideMobileDock = false,
  programName,
}: Props) {
  const pathname = usePathname() || '';
  const auth = useAuth();
  const [hash, setHash] = useState('');
  const items = buildCursoAppNavItems(slug);
  const activeId = activeCursoAppNavId(pathname, hash);
  const title = programName || cursoAppDisplayName(slug);
  const initial =
    (auth.user?.name || auth.user?.email || 'M').trim().charAt(0).toUpperCase() || 'M';

  useEffect(() => {
    const sync = () => setHash(typeof window !== 'undefined' ? window.location.hash : '');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [pathname]);

  return (
    <div className="relative min-h-screen">
      <aside
        className="fixed bottom-0 left-0 top-16 z-30 hidden w-[13.5rem] flex-col border-r border-black/10 bg-palette-cream px-3 py-5 md:flex lg:top-[4.5rem]"
        aria-label={`Navegación de ${title}`}
      >
        <Link
          href={items[0]?.href || '/'}
          className="mb-8 px-3 font-montserrat text-[15px] font-semibold tracking-tight text-black"
        >
          {title === 'Cuerpo Autónomo' ? (
            <span className="block leading-tight">
              Cuerpo
              <br />
              Autónomo
            </span>
          ) : (
            title
          )}
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {items.map((item) => {
            const Icon = ICONS[item.id];
            const active = activeId === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-montserrat text-[14px] transition ${
                  active
                    ? 'bg-black/[0.06] font-semibold text-black'
                    : 'font-medium text-black/70 hover:bg-black/[0.04] hover:text-black'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0 text-black" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/cuenta"
          className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-black/[0.04]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-black/20 bg-white text-[12px] font-semibold text-black">
            {initial}
          </span>
          <span className="truncate font-montserrat text-[13px] font-medium text-black">
            {auth.user?.name?.split(' ')[0] || 'Cuenta'}
          </span>
        </Link>
      </aside>

      <div className="md:pl-[13.5rem]">
        <div className={hideMobileDock ? undefined : 'pb-24 md:pb-0'}>{children}</div>
      </div>

      {!hideMobileDock ? (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
          aria-label={`Navegación de ${title}`}
        >
          <div className="mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-[1.35rem] border border-black/10 bg-palette-cream/95 px-2 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.12)] backdrop-blur-md">
            {items.map((item) => {
              const Icon = ICONS[item.id];
              const active = activeId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 ${
                    active ? 'bg-black/[0.06]' : ''
                  }`}
                >
                  <Icon className="h-5 w-5 text-black" aria-hidden />
                  <span
                    className={`max-w-full truncate font-montserrat text-[10px] tracking-wide ${
                      active ? 'font-semibold text-black' : 'font-medium text-black/65'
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
