'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/useAuth';
import CursoAppShell from '../PageComponent/Course/CursoAppShell';
import { resolveAppNavSlug } from '../../lib/cursoAppNav';
import { routes } from '../../constants/routes';
import { PlataformaChromeContext } from './PlataformaChromeContext';

function loginRedirectUrl(pathname: string) {
  const callback = pathname && pathname !== '/' ? pathname : '/cuerpo-autonomo/inicio';
  return `${routes.user.login}?callbackUrl=${encodeURIComponent(callback)}`;
}

export default function PlataformaShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '/';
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
      router.replace(loginRedirectUrl(pathname));
    }
  }, [ready, auth.user, pathname, router]);

  if (!ready || !auth.user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-palette-cream font-montserrat text-sm text-black/60">
        Cargando…
      </div>
    );
  }

  const slug = resolveAppNavSlug(auth.user);

  return (
    <PlataformaChromeContext.Provider value={true}>
      <CursoAppShell slug={slug}>{children}</CursoAppShell>
    </PlataformaChromeContext.Provider>
  );
}
