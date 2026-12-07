'use client';

import { notFound } from 'next/navigation';
import CursoSectionLocked, {
  type LockedSeccion,
} from '../../../../../components/PageComponent/Course/CursoSectionLocked';

const VALID: LockedSeccion[] = ['practica', 'progreso', 'comunidad'];

export default function CursoDesbloqueaPage({
  params,
}: {
  params: { cursoNombre: string; seccion: string };
}) {
  const seccion = params.seccion as LockedSeccion;
  if (!VALID.includes(seccion)) {
    notFound();
  }

  return <CursoSectionLocked slug={params.cursoNombre} seccion={seccion} />;
}
