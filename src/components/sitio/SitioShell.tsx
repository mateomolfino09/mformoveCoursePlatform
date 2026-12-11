'use client';

import type { ReactNode } from 'react';
import SitioHeader from './SitioHeader';
import SitioMobileDock from './SitioMobileDock';
import { SitioChromeContext } from './SitioChromeContext';

export default function SitioShell({ children }: { children: ReactNode }) {
  return (
    <SitioChromeContext.Provider value={true}>
      <div className="relative min-h-screen pb-[calc(3.75rem+1.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        <SitioHeader />
        {children}
        <SitioMobileDock />
      </div>
    </SitioChromeContext.Provider>
  );
}
