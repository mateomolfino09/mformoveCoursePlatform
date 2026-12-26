import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Mi cuenta',
  description: 'Gestioná tu perfil, programas, pagos y acceso a contenido en MMOVE.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CuentaSectionLayout({ children }: { children: ReactNode }) {
  return children;
}
