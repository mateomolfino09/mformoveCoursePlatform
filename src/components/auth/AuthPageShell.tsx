'use client';

import type { ReactNode } from 'react';
import imageLoader from '../../../imageLoader';
import { CldImage } from 'next-cloudinary';
import SitioHeader from '../sitio/SitioHeader';
import SitioMobileDock from '../sitio/SitioMobileDock';
import { SitioChromeContext } from '../sitio/SitioChromeContext';
import { REGISTER_BG } from '../../constants/authFormDesign';
import Footer from '../Footer';

type Props = {
  children: ReactNode;
  /** Cloudinary public id; por defecto el mismo fondo de registro. */
  backgroundId?: string;
  showFooter?: boolean;
};

/**
 * Shell compartido para login / registro / recupero:
 * mismo header y dock que el Sitio, fondo oscuro y card centrada.
 */
export default function AuthPageShell({
  children,
  backgroundId = REGISTER_BG,
  showFooter = true,
}: Props) {
  return (
    <SitioChromeContext.Provider value={true}>
      <div className="relative min-h-[100dvh] bg-palette-ink text-palette-cream font-montserrat pb-24 md:pb-0">
        <SitioHeader />

        <div
          className="pointer-events-none absolute inset-0 z-0 min-h-[100dvh] overflow-hidden"
          aria-hidden
        >
          <CldImage
            src={backgroundId}
            alt=""
            fill
            priority
            className="object-cover opacity-65 md:opacity-60"
            style={{ objectPosition: 'center center' }}
            loader={imageLoader}
          />
          <div className="absolute inset-0 bg-black/50 md:bg-black/55" />
        </div>

        <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-3 py-24 sm:px-6 md:px-6 md:pb-16 md:pt-32">
          {children}
        </div>

        {showFooter ? (
          <div className="relative z-10">
            <Footer />
          </div>
        ) : null}

        <SitioMobileDock />
      </div>
    </SitioChromeContext.Provider>
  );
}
