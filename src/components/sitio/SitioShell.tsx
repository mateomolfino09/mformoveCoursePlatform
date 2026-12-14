'use client';

import type { ReactNode } from 'react';
import LoginModal from '../PageComponent/Login/LoginModal';
import SitioHeader from './SitioHeader';
import SitioMobileDock from './SitioMobileDock';
import { SitioChromeContext } from './SitioChromeContext';

export default function SitioShell({ children }: { children: ReactNode }) {
  return (
    <SitioChromeContext.Provider value={true}>
      <div className="relative min-h-screen pb-[calc(4.25rem+1.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        <SitioHeader />
        {children}
        <SitioMobileDock />
        {/* Modal de login disponible en todo el sitio (home/manifiesto no montan MainSideBar). */}
        <LoginModal />
      </div>
    </SitioChromeContext.Provider>
  );
}
