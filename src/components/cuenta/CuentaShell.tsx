'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AdjustmentsHorizontalIcon,
  Bars3Icon,
  CreditCardIcon,
  HomeIcon,
  RectangleStackIcon,
  ShieldCheckIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AdminThemeToggle } from '../admin/AdminThemeToggle';
import { useAdminTheme, type AdminTheme } from '../admin/useAdminTheme';
import { useAuth } from '../../hooks/useAuth';
import { useLogout } from '../../hooks/useLogout';
import { formatDisplayFirstName } from '../../lib/formatDisplayTitle';
import { escuelaHomePath } from '../../lib/escuelaPaths';
import { userBelongsToEscuelaClient } from '../../lib/clientEscuelaAccess';

const NAV = [
  { href: '/cuenta', label: 'Resumen', icon: HomeIcon },
  { href: '/cuenta/programas', label: 'Programas', icon: RectangleStackIcon },
  { href: '/cuenta/datos', label: 'Datos', icon: UserIcon },
  { href: '/cuenta/pagos', label: 'Pagos', icon: CreditCardIcon },
  { href: '/cuenta/preferencias', label: 'Preferencias', icon: AdjustmentsHorizontalIcon },
  { href: '/cuenta/seguridad', label: 'Seguridad', icon: ShieldCheckIcon },
];

type CuentaThemeContextValue = {
  theme: AdminTheme;
  setTheme: (theme: AdminTheme) => void;
};

const CuentaThemeContext = createContext<CuentaThemeContextValue | null>(null);

export function useCuentaTheme() {
  const value = useContext(CuentaThemeContext);
  if (!value) {
    throw new Error('useCuentaTheme debe usarse dentro de CuentaShell');
  }
  return value;
}

function isActive(pathname: string, href: string) {
  if (href === '/cuenta') return pathname === '/cuenta';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function currentLabel(pathname: string) {
  return NAV.find((item) => isActive(pathname, item.href))?.label || 'Mi cuenta';
}

export default function CuentaShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/cuenta';
  const auth = useAuth();
  const { performLogout } = useLogout('/');
  const { theme, setTheme } = useAdminTheme();
  const firstName = formatDisplayFirstName(auth.user?.name);
  const showEscuela = userBelongsToEscuelaClient(auth.user);
  const [showNav, setShowNav] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      setShowNav(!mobile);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-admin-active', 'true');
    root.setAttribute('data-admin-theme', theme);
    return () => {
      root.removeAttribute('data-admin-active');
      root.removeAttribute('data-admin-theme');
    };
  }, [theme]);

  const closeIfMobile = () => {
    if (isMobile) setShowNav(false);
  };

  return (
    <CuentaThemeContext.Provider value={{ theme, setTheme }}>
      <div
        data-admin-shell
        data-admin-theme={theme}
        className="min-h-screen bg-[var(--admin-bg)] text-[var(--admin-fg)]"
      >
        <header className="fixed top-0 z-40 box-border flex h-[var(--admin-topbar)] w-full items-center justify-between border-b border-[var(--admin-border)] bg-[var(--admin-surface)] !px-3 !py-0 md:!px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/"
              className="flex h-[var(--admin-topbar)] shrink-0 items-center pr-2 font-montserrat text-[13px] font-semibold uppercase tracking-[0.18em] text-[var(--admin-fg)] hover:opacity-80"
            >
              MMOVE
            </Link>
            <button
              type="button"
              aria-label={showNav ? 'Ocultar menú' : 'Mostrar menú'}
              onClick={() => setShowNav((value) => !value)}
              className="rounded-[var(--admin-radius)] p-1.5 text-[var(--admin-muted)] hover:bg-[var(--admin-hover)] hover:text-[var(--admin-fg)]"
            >
              <Bars3Icon className="h-5 w-5" />
            </button>
            <p className="truncate text-[13px] text-[var(--admin-muted)]">{currentLabel(pathname)}</p>
          </div>
          <div className="flex items-center gap-2">
            <AdminThemeToggle theme={theme} onChange={setTheme} />
            {firstName ? (
              <p className="hidden truncate text-[12px] text-[var(--admin-muted)] sm:block">{firstName}</p>
            ) : null}
            <button
              type="button"
              onClick={() => performLogout('/')}
              className="rounded-[var(--admin-radius)] px-2 py-1 text-[12px] text-[var(--admin-muted)] hover:bg-[var(--admin-hover)] hover:text-[var(--admin-fg)]"
            >
              Salir
            </button>
          </div>
        </header>

        {showNav && isMobile ? (
          <button
            type="button"
            aria-label="Cerrar menú"
            className="fixed inset-0 z-20 bg-black/30"
            onClick={() => setShowNav(false)}
          />
        ) : null}

        <aside
          className={`fixed left-0 z-30 flex w-[var(--admin-sidebar)] flex-col border-r border-[var(--admin-border)] bg-[var(--admin-surface)] transition-transform duration-[var(--admin-ease)] top-[var(--admin-topbar)] h-[calc(100vh-var(--admin-topbar))] ${
            showNav ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Secciones de la cuenta">
            <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-[var(--admin-subtle)]">
              Mi cuenta
            </p>
            <ul className="space-y-0.5">
              {NAV.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={closeIfMobile}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2 rounded-[var(--admin-radius)] px-2 py-1.5 text-[13px] transition-colors duration-[var(--admin-ease)] ${
                        active
                          ? 'bg-[var(--admin-selected)] font-medium text-[var(--admin-fg)]'
                          : 'text-[var(--admin-muted)] hover:bg-[var(--admin-hover)] hover:text-[var(--admin-fg)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="space-y-0.5 border-t border-[var(--admin-border)] px-3 py-3">
            {showEscuela ? (
              <Link
                href={escuelaHomePath()}
                onClick={closeIfMobile}
                className="flex items-center rounded-[var(--admin-radius)] px-2 py-1.5 text-[12px] text-[var(--admin-muted)] hover:bg-[var(--admin-hover)] hover:text-[var(--admin-fg)]"
              >
                Ir a la Escuela
              </Link>
            ) : null}
            <Link
              href="/"
              onClick={closeIfMobile}
              className="flex items-center rounded-[var(--admin-radius)] px-2 py-1.5 text-[12px] text-[var(--admin-muted)] hover:bg-[var(--admin-hover)] hover:text-[var(--admin-fg)]"
            >
              Ver sitio
            </Link>
          </div>
        </aside>

        <main
          className={`admin-main min-h-screen transition-[padding] duration-[var(--admin-ease)] ${
            showNav && !isMobile ? 'pl-[var(--admin-sidebar)]' : ''
          }`}
        >
          <div className="w-full max-w-[960px] px-4 pb-16 md:px-8">{children}</div>
        </main>
      </div>
    </CuentaThemeContext.Provider>
  );
}
