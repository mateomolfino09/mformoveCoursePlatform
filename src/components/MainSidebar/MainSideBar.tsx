'use client'
import { useAuth } from '../../hooks/useAuth'
import React, { useEffect, useState } from 'react';
import MainSideBarDash from './MainSideBarDash';
import { useSnapshot } from 'valtio';
import state from '../../valtio';
import LoginModal from '../PageComponent/Login/LoginModal';
import HeaderUnified from '../HeaderUnified';
import { MembershipNavProvider } from './MembershipNavContext';
import CursoAppShell from '../PageComponent/Course/CursoAppShell';
import { resolveAppNavSlug } from '../../lib/cursoAppNav';
import { useSitioChrome } from '../sitio/SitioChromeContext';
import { usePlataformaChrome } from '../plataforma/PlataformaChromeContext';

interface Props {
  children: any;
  where: any;
  forceStandardHeader?: boolean;
  onMenuClick?: () => void;
  sidebarOpen?: boolean;
  forceLightTheme?: boolean;
  /** Evita absolute/h-full para que el scroll de ventana funcione (hub de contenido, etc.). */
  flowLayout?: boolean;
  className?: string;
  /** Desactivar el rail del programa (checkout, login, landings comerciales). */
  skipAppNav?: boolean;
}

const MainSideBar = ({
  children,
  where,
  forceStandardHeader = false,
  onMenuClick,
  sidebarOpen,
  forceLightTheme = false,
  flowLayout = false,
  className = '',
  skipAppNav = false,
}: Props) => {  
  const auth = useAuth()
  const [showNav, setShowNav] = useState(false);
  const snap = useSnapshot(state);
  const inSitio = useSitioChrome();
  const inPlataforma = usePlataformaChrome();

  const toggleNav = () => {
    setShowNav(!showNav)
  }

  useEffect(() => {
    state.systemNavOpen = showNav;
    return () => {
      state.systemNavOpen = false;
    };
  }, [showNav]);

  // Sitio: header público en layout. Plataforma: CursoAppShell en layout.
  const showLegacyHeader = !inSitio && !inPlataforma;
  const wrapWithAppNav =
    Boolean(auth.user) && !skipAppNav && !inSitio && !inPlataforma;
  const appNavSlug = resolveAppNavSlug(auth.user);

  const content = where === 'membership' ? (
    <MembershipNavProvider value={{ toggleNav, showNav }}>
      {children}
    </MembershipNavProvider>
  ) : (
    children
  );

  return (
    <div
      className={`${flowLayout ? 'relative w-full min-h-screen' : 'absolute w-full h-full'} ${className}`.trim()}
    >
      {showLegacyHeader ? (
        <HeaderUnified
          user={auth.user}
          toggleNav={toggleNav}
          where={where}
          showNav={showNav}
          forceStandardHeader={forceStandardHeader}
          onMenuClick={onMenuClick}
          sidebarOpen={sidebarOpen}
          forceLightTheme={forceLightTheme}
        />
      ) : null}
      {showLegacyHeader && showNav ? (
        <MainSideBarDash showNav={showNav} where={where} toggleNav={toggleNav}/>
      ) : null}
      {/* En sitio el modal vive en SitioShell (evita doble mount). */}
      {snap.loginForm && !inSitio ? <LoginModal /> : null}
      {wrapWithAppNav ? (
        <CursoAppShell slug={appNavSlug}>{content}</CursoAppShell>
      ) : (
        content
      )}
    </div>
  )
}

export default MainSideBar
