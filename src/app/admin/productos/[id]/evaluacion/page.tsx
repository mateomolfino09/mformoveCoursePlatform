'use client';

import { Suspense } from 'react';
import PhysicalAssessmentAdmin from '../../../../../components/PageComponent/Products/PhysicalAssessmentAdmin';

export default function Page({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm text-gray-700">Cargando evaluación…</p>}>
      <PhysicalAssessmentAdmin productId={params.id} />
    </Suspense>
  );
}
