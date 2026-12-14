import type { Metadata } from 'next';

const DESCRIPTION =
  'Por qué existe MMOVE, en qué creemos y quién está detrás. Movimiento para entender tu cuerpo y entrenar con criterio propio.';

export const metadata: Metadata = {
  title: 'Manifiesto · MMOVE',
  description: DESCRIPTION,
  openGraph: {
    title: 'Manifiesto · MMOVE',
    description: DESCRIPTION,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Manifiesto · MMOVE',
    description: DESCRIPTION,
  },
};

export default function NosotrosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
