'use client';

import { Suspense } from 'react';
import PhysicalAssessmentProgress from '../../../../components/PageComponent/Course/PhysicalAssessmentProgress';

export default function Page({ params }: { params: { cursoNombre: string } }) {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-sm">Cargando…</p>}>
      <PhysicalAssessmentProgress slug={params.cursoNombre} />
    </Suspense>
  );
}
