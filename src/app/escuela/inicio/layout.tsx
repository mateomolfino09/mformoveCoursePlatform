import type { Metadata } from 'next';
import { pageMetadata } from '../../../lib/pageMetadata';

export const metadata: Metadata = pageMetadata(
  'Escuela',
  'Mi espacio del alumno en la Escuela Online de Movimiento.'
);

export default function EscuelaInicioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
