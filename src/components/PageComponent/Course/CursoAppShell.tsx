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
import { isEscuelaPath } from '../../../lib/escuelaPaths';
import { CURSO_APP_NAV_ICONS, NavLockIcon } from './cursoAppNavIcons';
import EscuelaClasesCerradasDialog from '../Escuela/EscuelaClasesCerradasDialog';
import { useAuth } from '../../../hooks/useAuth';
import { routes } from '../../../constants/routes';
import { formatDisplayFirstName } from '../../../lib/formatDisplayTitle';
import state from '../../../valtio';
import {
  activeCursoAppNavId,
  buildCursoAppNavItems,
  cursoAppNavTitle,
  isCursoClassPracticePath,
  resolveAppNavAccess,
  resolveAppNavSlug,
  resolveCursoAppTheme,
  splitCursoAppNavItems,
  type CursoAppNavTheme,
} from '../../../lib/cursoAppNav';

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
  const immersiveClass = isCursoClassPracticePath(pathname);
  const auth = useAuth();
  const snap = useSnapshot(state);
  const [hash, setHash] = useState('');
  const [entrenarCerrado, setEntrenarCerrado] = useState(false);
  const [mensajeCierre, setMensajeCierre] = useState('');
  const [lockOpen, setLockOpen] = useState(false);

  const slug = slugProp || resolveAppNavSlug(auth.user);
  const accessFromUser = resolveAppNavAccess(auth.user, slug);
  const hasCourseAccess =
    courseAccessProp !== undefined ? courseAccessProp : accessFromUser.hasCourseAccess;
  const hasMentorshipAccess =
    mentorshipAccessProp !== undefined
      ? mentorshipAccessProp
      : accessFromUser.hasMentorshipAccess;

  const escuelaSurface = isEscuelaPath(pathname);
  const items = buildCursoAppNavItems(slug, {
    hasCourseAccess,
    hasMentorshipAccess,
    escuela: escuelaSurface,
    entrenarCerrado: escuelaSurface && hasCourseAccess && entrenarCerrado,
  });
  const { program: programItems, mentorship: mentorshipItems } =
    splitCursoAppNavItems(items);
  const activeId = activeCursoAppNavId(pathname, hash);
  const onCuenta = pathname === '/cuenta' || pathname.startsWith('/cuenta/');
  const title = cursoAppNavTitle(pathname, slug, programName);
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
    if (!escuelaSurface || !auth.user || !hasCourseAccess) {
      setEntrenarCerrado(false);
      setMensajeCierre('');
      return;
    }
    const preview =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('preview') === '1' &&
      auth.user.rol === 'Admin';
    if (preview) {
      setEntrenarCerrado(false);
      setMensajeCierre('');
      return;
    }
    let cancelled = false;
    fetch('/api/escuela/inicio', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || cancelled) return;
        setEntrenarCerrado(Boolean(json?.entrenamiento?.clasesCerradas));
        setMensajeCierre(
          typeof json?.entrenamiento?.mensajeCierre === 'string'
            ? json.entrenamiento.mensajeCierre
            : ''
        );
      })
      .catch(() => {
        if (!cancelled) {
          setEntrenarCerrado(false);
          setMensajeCierre('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [escuelaSurface, auth.user, hasCourseAccess, pathname]);

  useEffect(() => {
    if (nested) {
      if (hideMobileDock) state.cursoAppNavHideDock = true;
      return () => {
        if (hideMobileDock) state.cursoAppNavHideDock = false;
      };
    }
    if (immersiveClass) {
      state.cursoAppNavActive = false;
      state.cursoAppNavTheme = 'dark';
      state.cursoAppNavHideDock = true;
      return () => {
        state.cursoAppNavActive = false;
        state.cursoAppNavTheme = 'light';
        state.cursoAppNavHideDock = false;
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
  }, [theme, nested, hideMobileDock, immersiveClass]);

  if (nested) {
    return <>{children}</>;
  }

  if (immersiveClass) {
    return <>{children}</>;
  }

  const hideDock = hideMobileDock || snap.cursoAppNavHideDock;

  // Sin borde: el header se empalma al mismo color y no debe verse un separador.
  const asideClass = dark ? 'bg-palette-ink' : 'bg-white';
  const brandClass = dark ? 'text-white' : 'text-black';
  const focusRing = dark
    ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-palette-sage-cream/45 focus-visible:ring-offset-2 focus-visible:ring-offset-palette-ink'
    : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 focus-visible:ring-offset-2 focus-visible:ring-offset-white';
  const linkIdle = dark
    ? 'font-medium text-palette-cream/62 hover:bg-white/[0.045] hover:text-palette-cream'
    : 'font-medium text-black/62 hover:bg-black/[0.035] hover:text-black';
  const linkLocked = dark
    ? 'font-medium text-palette-cream/40 hover:bg-white/[0.03] hover:text-palette-cream/40'
    : 'font-medium text-black/40 hover:bg-black/[0.03] hover:text-black/40';
  const linkActive = dark
    ? 'bg-palette-sage-cream/[0.12] font-medium text-palette-cream shadow-[inset_2px_0_0_0_rgba(232,233,212,0.88)]'
    : 'bg-black/[0.05] font-medium text-black shadow-[inset_2px_0_0_0_rgba(20,20,17,0.72)]';
  const iconIdle = dark ? 'text-palette-cream/70' : 'text-black/70';
  const iconActive = dark ? 'text-palette-sage-cream' : 'text-black';
  const iconLocked = dark ? 'text-palette-cream/40' : 'text-black/40';
  const avatarClass = dark
    ? 'border-white/20 bg-white/[0.06] text-palette-cream'
    : 'border-black/15 bg-white text-black';
  const dockShell = dark ? 'bg-palette-ink' : 'bg-white';
  const dockActive = dark ? 'bg-palette-sage-cream/[0.12]' : 'bg-black/[0.05]';
  const dockLabelIdle = dark ? 'font-medium text-palette-cream/62' : 'font-medium text-black/62';
  const dockLabelLocked = dark ? 'font-medium text-palette-cream/40' : 'font-medium text-black/40';
  const dockLabelActive = dark ? 'font-medium text-palette-cream' : 'font-medium text-black';

  const renderNavLink = (item: (typeof items)[number], mobile = false) => {
    const Icon = CURSO_APP_NAV_ICONS[item.id];
    const active = activeId === item.id;
    const locked = Boolean(item.locked);
    const iconTone = locked ? iconLocked : active ? iconActive : iconIdle;
    const lockTone = dark ? 'text-palette-cream/40' : 'text-black/40';
    const blockEntrenar =
      item.id === 'entrenar' && escuelaSurface && hasCourseAccess && entrenarCerrado;

    if (mobile) {
      if (blockEntrenar) {
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setLockOpen(true)}
            className={`flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-2 transition ${focusRing}`}
            aria-label={`${item.label} (bloqueado)`}
          >
            <span className="relative">
              <Icon className={`h-[18px] w-[18px] ${iconTone}`} />
              <span className="absolute -right-3 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-palette-ink ring-1 ring-white/20">
                <NavLockIcon className={`h-4 w-4 ${lockTone}`} />
              </span>
            </span>
            <span
              className={`max-w-full truncate font-montserrat text-[9px] tracking-[0.04em] ${dockLabelLocked}`}
            >
              {item.label}
            </span>
          </button>
        );
      }
      return (
        <Link
          key={item.id}
          href={item.href}
          className={`flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-2 transition ${focusRing} ${
            active ? dockActive : ''
          }`}
          aria-current={active ? 'page' : undefined}
          aria-label={locked ? `${item.label} (bloqueado)` : item.label}
        >
          <span className="relative">
            <Icon className={`h-[18px] w-[18px] ${iconTone}`} />
            {locked ? (
              <span className="absolute -right-3 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-palette-ink ring-1 ring-white/20">
                <NavLockIcon className={`h-4 w-4 ${lockTone}`} />
              </span>
            ) : null}
          </span>
          <span
            className={`max-w-full truncate font-montserrat text-[9px] tracking-[0.04em] ${
              active ? dockLabelActive : locked ? dockLabelLocked : dockLabelIdle
            }`}
          >
            {item.label}
          </span>
        </Link>
      );
    }

    if (blockEntrenar) {
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => setLockOpen(true)}
          className={`flex min-h-[44px] w-full items-center gap-3 rounded-[0.9rem] px-3 py-2.5 text-left font-montserrat text-[13.5px] tracking-[0.01em] transition ${focusRing} ${linkLocked}`}
          aria-label={`${item.label} (bloqueado)`}
        >
          <Icon className={`h-[18px] w-[18px] shrink-0 ${iconTone}`} />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          <NavLockIcon className={`h-6 w-6 shrink-0 ${lockTone}`} />
        </button>
      );
    }

    return (
      <Link
        key={item.id}
        href={item.href}
        className={`flex min-h-[44px] items-center gap-3 rounded-[0.9rem] px-3 py-2.5 font-montserrat text-[13.5px] tracking-[0.01em] transition ${focusRing} ${
          active ? linkActive : locked ? linkLocked : linkIdle
        }`}
        aria-current={active ? 'page' : undefined}
        aria-label={locked ? `${item.label} (bloqueado)` : item.label}
      >
        <Icon className={`h-[18px] w-[18px] shrink-0 ${iconTone}`} />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {locked ? <NavLockIcon className={`h-6 w-6 shrink-0 ${lockTone}`} /> : null}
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
              className={`mb-4 px-3 font-montserrat text-[10px] font-medium uppercase tracking-[0.22em] ${
                dark ? 'text-palette-cream/42' : 'text-black/42'
              }`}
            >
              {title}
            </p>

            <nav className="flex flex-col gap-0.5">
              {programItems.map((item) => renderNavLink(item))}
            </nav>

            <div className="mt-auto">
              {mentorshipItems.length ? (
                <div
                  className={`mb-3 rounded-[1.15rem] px-1 py-3 ${
                    dark ? 'bg-white/[0.03]' : 'bg-black/[0.025]'
                  }`}
                >
                  <p
                    className={`mb-2 px-3 font-montserrat text-[10px] font-medium uppercase tracking-[0.2em] ${
                      dark ? 'text-palette-cream/38' : 'text-black/38'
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
                className={`mb-1 flex min-h-[44px] items-center gap-3 rounded-[0.9rem] px-3 py-2.5 font-montserrat text-[12.5px] tracking-[0.02em] transition ${focusRing} ${
                  dark
                    ? 'text-palette-cream/55 hover:bg-white/[0.045] hover:text-palette-cream'
                    : 'text-black/55 hover:bg-black/[0.035] hover:text-black'
                }`}
              >
                Volver al sitio
              </Link>

              <Link
                href="/cuenta"
                aria-current={onCuenta ? 'page' : undefined}
                className={`flex min-h-[44px] items-center gap-3 rounded-[0.9rem] px-3 py-2.5 transition ${focusRing} ${
                  onCuenta
                    ? linkActive
                    : dark
                      ? 'hover:bg-white/[0.045]'
                      : 'hover:bg-black/[0.035]'
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-semibold ${avatarClass}`}
                >
                  {initial}
                </span>
                <span className={`truncate font-montserrat text-[13px] font-medium tracking-[0.01em] ${brandClass}`}>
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
              className={`mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-[1.35rem] px-2 py-2 shadow-none ${dockShell}`}
            >
              {/* Dock: programa primero; mentoría al final como apartado aparte. */}
              {programItems.map((item) => renderNavLink(item, true))}
              {mentorshipItems.map((item) => renderNavLink(item, true))}
            </div>
          </nav>
        ) : null}

        <EscuelaClasesCerradasDialog
          open={lockOpen}
          message={mensajeCierre || 'Las clases se abren cuando empieza tu formación.'}
          onClose={() => setLockOpen(false)}
        />
      </div>
    </CursoAppShellNestedContext.Provider>
  );
}
