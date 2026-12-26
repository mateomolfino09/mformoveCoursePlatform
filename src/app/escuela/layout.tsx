import type { Metadata } from 'next';
import { pageMetadata } from '../../lib/pageMetadata';

export const metadata: Metadata = pageMetadata(
  'Escuela Online de Movimiento',
  'Escuela online de movimiento creada por Mateo Molfino. Recorrido inicial de 12 semanas, entrenamiento de fuerza, movilidad y movimiento, evaluaciones, encuentros y Cuerpo Autónomo incluido.'
);

export default function EscuelaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
