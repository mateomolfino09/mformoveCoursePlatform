'use client';

import type { ReactNode } from 'react';
import SitioHeader from './SitioHeader';
import { SitioChromeContext } from './SitioChromeContext';

export default function SitioShell({ children }: { children: ReactNode }) {
  return (
    <SitioChromeContext.Provider value={true}>
      <div className="relative min-h-screen">
        <SitioHeader />
        {children}
      </div>
    </SitioChromeContext.Provider>
  );
}
