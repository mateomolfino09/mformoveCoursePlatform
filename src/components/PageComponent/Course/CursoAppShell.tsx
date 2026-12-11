'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useSnapshot } from 'valtio';
import {
  AcademicCapIcon,
  BookOpenIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  HomeIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../../../hooks/useAuth';
import { routes } from '../../../constants/routes';
import { formatDisplayFirstName } from '../../../lib/formatDisplayTitle';
import state from '../../../valtio';
import {
  activeCursoAppNavId,
  buildCursoAppNavItems,
  cursoAppDisplayName,
  resolveAppNavAccess,
  resolveAppNavSlug,
  resolveCursoAppTheme,
  splitCursoAppNavItems,
  type CursoAppNavId,
  type CursoAppNavTheme,
} from '../../../lib/cursoAppNav';

const ICONS: Record<CursoAppNavId, typeof HomeIcon> = {
  inicio: HomeIcon,
  practica: BookOpenIcon,
  progreso: ChartBarIcon,
  comunidad: ChatBubbleLeftRightIcon,
  mentoria: AcademicCapIcon,
};

/** Ancho del rail: debe coincidir con el offset del header (`md:pl-[13.5rem]`). */
export const CURSO_APP_NAV_WIDTH_CLASS = 'md:pl-[13.5rem]';

const CursoAppShellNestedContext = createContext(false);

type Props = {
  slug?: string;
  children: ReactNode;
  /** Durante la evaluación activa, ocultar el dock móvil para no tapar CTAs. */
  hideMobileDock?: boolean;
  programName?: string;
  /** Forzar tema; por defecto se infiere de la ruta. */
  theme?: CursoAppNavTheme;
  hasCourseAccess?: boolean;
  hasMentorshipAccess?: boolean;
};

export default function CursoAppShell({
  slug: slugProp,
  children,
  hideMobileDock = false,
  programName,
  theme: themeProp,
  hasCourseAccess: courseAccessProp,
  hasMentorshipAccess: mentorshipAccessProp,
}: Props) {
  const nested = useContext(CursoAppShellNestedContext);
  const pathname = usePathname() || '';
  const auth = useAuth();
  const snap = useSnapshot(state);
  const [hash, setHash] = useState('');

  const slug = slugProp || resolveAppNavSlug(auth.user);
  const accessFromUser = resolveAppNavAccess(auth.user, slug);
  const hasCourseAccess =
    courseAccessProp !== undefined ? courseAccessProp : accessFromUser.hasCourseAccess;
  const hasMentorshipAccess =
    mentorshipAccessProp !== undefined
      ? mentorshipAccessProp
      : accessFromUser.hasMentorshipAccess;

  const items = buildCursoAppNavItems(slug, {
    hasCourseAccess,
    hasMentorshipAccess,
  });
  const { program: programItems, mentorship: mentorshipItems } =
    splitCursoAppNavItems(items);
  const activeId = activeCursoAppNavId(pathname, hash);
  const onCuenta = pathname === '/cuenta' || pathname.startsWith('/cuenta/');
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
    if (nested) {
      if (hideMobileDock) state.cursoAppNavHideDock = true;
      return () => {
        if (hideMobileDock) state.cursoAppNavHideDock = false;
      };
    }
    state.cursoAppNavActive = true;
    state.cursoAppNavTheme = theme;
    state.cursoAppNavHideDock = hideMobileDock;
    return () => {
      state.cursoAppNavActive = false;
      state.cursoAppNavTheme = 'light';
      state.cursoAppNavHideDock = false;
    };
  }, [theme, nested, hideMobileDock]);

  if (nested) {
    return <>{children}</>;
  }

  const hideDock = hideMobileDock || snap.cursoAppNavHideDock;

  // Sin borde: el header se empalma al mismo color y no debe verse un separador.
  const asideClass = dark ? 'bg-palette-ink' : 'bg-white';
  const brandClass = dark ? 'text-white' : 'text-black';
  const linkIdle = dark
    ? 'font-medium text-white/70 hover:bg-white/[0.06] hover:text-white'
    : 'font-medium text-black/70 hover:bg-black/[0.04] hover:text-black';
  const linkLocked = dark
    ? 'font-medium text-white/55 hover:bg-white/[0.06] hover:text-white/75'
    : 'font-medium text-black/55 hover:bg-black/[0.04] hover:text-black/75';
  const linkActive = dark
    ? 'bg-white/[0.1] font-semibold text-white'
    : 'bg-black/[0.06] font-semibold text-black';
  const iconClass = dark ? 'text-white' : 'text-black';
  const iconLocked = dark ? 'text-white/55' : 'text-black/55';
  const avatarClass = dark
    ? 'border-white/25 bg-white/10 text-white'
    : 'border-black/20 bg-white text-black';
  const dockShell = dark
    ? 'border-white/15 bg-palette-ink/95 shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
    : 'border-black/10 bg-white/95 shadow-[0_8px_32px_rgba(0,0,0,0.12)]';
  const dockActive = dark ? 'bg-white/[0.1]' : 'bg-black/[0.06]';
  const dockLabelIdle = dark ? 'font-medium text-white/70' : 'font-medium text-black/65';
  const dockLabelLocked = dark ? 'font-medium text-white/55' : 'font-medium text-black/55';
  const dockLabelActive = dark ? 'font-semibold text-white' : 'font-semibold text-black';

  const renderNavLink = (item: (typeof items)[number], mobile = false) => {
    const Icon = ICONS[item.id];
    const active = activeId === item.id;
    const locked = Boolean(item.locked);

    if (mobile) {
      return (
        <Link
          key={item.id}
          href={item.href}
          className={`flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 ${
            active ? dockActive : ''
          }`}
          aria-label={locked ? `${item.label} (bloqueado)` : item.label}
        >
          <span className="relative">
            <Icon
              className={`h-5 w-5 ${locked ? iconLocked : iconClass}`}
              aria-hidden
            />
            {locked ? (
              <LockClosedIcon
                className={`absolute -right-1.5 -top-1 h-3 w-3 ${iconLocked}`}
                aria-hidden
              />
            ) : null}
          </span>
          <span
            className={`max-w-full truncate font-montserrat text-[10px] tracking-wide ${
              active ? dockLabelActive : locked ? dockLabelLocked : dockLabelIdle
            }`}
          >
            {item.label}
          </span>
        </Link>
      );
    }

    return (
      <Link
        key={item.id}
        href={item.href}
        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 font-montserrat text-[14px] transition ${
          active ? linkActive : locked ? linkLocked : linkIdle
        }`}
        aria-label={locked ? `${item.label} (bloqueado)` : item.label}
      >
        <Icon className={`h-5 w-5 shrink-0 ${locked ? iconLocked : iconClass}`} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {locked ? (
          <LockClosedIcon className={`h-4 w-4 shrink-0 ${iconLocked}`} aria-hidden />
        ) : null}
      </Link>
    );
  };

  return (
    <CursoAppShellNestedContext.Provider value={true}>
      <div className="relative min-h-screen">
        <aside
          className={`fixed inset-y-0 left-0 z-[260] hidden w-[13.5rem] flex-col md:flex ${asideClass}`}
          aria-label={`Navegación de ${title}`}
        >
          {/* Misma altura/padding que el header (h-16 + py-3) para alinear MMOVE con el contenido */}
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

            <nav className="flex flex-col gap-1">
              {programItems.map((item) => renderNavLink(item))}
            </nav>

            <div className="mt-auto">
              {mentorshipItems.length ? (
                <div
                  className={`mb-3 rounded-2xl px-1 py-3 ${
                    dark ? 'bg-white/[0.04]' : 'bg-black/[0.03]'
                  }`}
                >
                  <p
                    className={`mb-2 px-3 font-montserrat text-[10px] font-semibold uppercase tracking-[0.16em] ${
                      dark ? 'text-white/40' : 'text-black/40'
                    }`}
                  >
                    Mentoría
                  </p>
                  <nav className="flex flex-col gap-1">
                    {mentorshipItems.map((item) => renderNavLink(item))}
                  </nav>
                </div>
              ) : null}

              <Link
                href={routes.navegation.index}
                className={`mb-1 flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 font-montserrat text-[13px] transition ${
                  dark
                    ? 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                    : 'text-black/65 hover:bg-black/[0.04] hover:text-black'
                }`}
              >
                Volver al sitio
              </Link>

              <Link
                href="/cuenta"
                aria-current={onCuenta ? 'page' : undefined}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                  onCuenta
                    ? linkActive
                    : dark
                      ? 'hover:bg-white/[0.06]'
                      : 'hover:bg-black/[0.04]'
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-semibold ${avatarClass}`}
                >
                  {initial}
                </span>
                <span className={`truncate font-montserrat text-[13px] font-medium ${brandClass}`}>
                  {formatDisplayFirstName(auth.user?.name) || 'Cuenta'}
                </span>
              </Link>
            </div>
          </div>
        </aside>

        <div className={CURSO_APP_NAV_WIDTH_CLASS}>
          <div className={hideDock ? undefined : 'pb-24 md:pb-0'}>{children}</div>
        </div>

        {!hideDock ? (
          <nav
            className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
            aria-label={`Navegación de ${title}`}
          >
            <div
              className={`mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-[1.35rem] border px-2 py-2 backdrop-blur-md ${dockShell}`}
            >
              {/* Dock: programa primero; mentoría al final como apartado aparte. */}
              {programItems.map((item) => renderNavLink(item, true))}
              {mentorshipItems.length ? (
                <>
                  <span
                    className={`mx-0.5 my-1 w-px shrink-0 self-stretch ${
                      dark ? 'bg-white/20' : 'bg-black/15'
                    }`}
                    aria-hidden
                  />
                  {mentorshipItems.map((item) => renderNavLink(item, true))}
                </>
              ) : null}
            </div>
          </nav>
        ) : null}
      </div>
    </CursoAppShellNestedContext.Provider>
  );
}
