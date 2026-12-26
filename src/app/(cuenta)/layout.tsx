'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/useAuth';
import { routes } from '../../constants/routes';
import { saveRedirectUrl } from '../../utils/redirectQueue';
import CuentaShell from '../../components/cuenta/CuentaShell';

function loginRedirectUrl(pathname: string) {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const path = pathname && pathname !== '/' ? `${pathname}${search}` : '/cuenta';
  return `${routes.user.login}?callbackUrl=${encodeURIComponent(path)}`;
}

export default function CuentaLayout({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '/cuenta';
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!auth.user) {
        await auth.fetchUser();
      }
      if (cancelled) return;
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch once on mount / user change
  }, [auth.user]);

  useEffect(() => {
    if (!ready) return;
    if (!auth.user) {
      const next = `${pathname}${typeof window !== 'undefined' ? window.location.search : ''}`;
      saveRedirectUrl(next);
      router.replace(loginRedirectUrl(pathname));
    }
  }, [ready, auth.user, pathname, router]);

  if (!ready || !auth.user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--admin-bg,#fafafa)] font-montserrat text-[13px] text-[var(--admin-muted,#737373)]">
        Cargando…
      </div>
    );
  }

  return <CuentaShell>{children}</CuentaShell>;
}
