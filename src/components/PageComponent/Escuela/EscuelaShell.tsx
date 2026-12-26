'use client';

import MainSideBar from '../../MainSidebar/MainSideBar';
import { CURSO_APP_CONTENT_CLASS } from '../../../lib/cursoAppNav';
import { CursoAmbientGlow } from '../Course/cursoAppViz';

type Props = {
  current?: string;
  children: React.ReactNode;
};

export default function EscuelaShell({ children }: Props) {
  return (
    <MainSideBar where="membership" flowLayout>
      <div className="relative min-h-screen overflow-hidden bg-palette-ink font-montserrat text-palette-cream">
        <CursoAmbientGlow />
        <div className={`relative ${CURSO_APP_CONTENT_CLASS} pb-28 pt-24 md:pb-24 md:pt-28`}>
          {children}
        </div>
      </div>
    </MainSideBar>
  );
}
