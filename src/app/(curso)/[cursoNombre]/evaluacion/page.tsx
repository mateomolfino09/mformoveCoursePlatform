'use client';

import { Suspense } from 'react';
import PhysicalAssessmentFlow from '../../../../components/PageComponent/Course/PhysicalAssessmentFlow';

export default function Page({ params }: { params: { cursoNombre: string } }) {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-sm">Cargando…</p>}>
      <PhysicalAssessmentFlow slug={params.cursoNombre} />
    </Suspense>
  );
}
