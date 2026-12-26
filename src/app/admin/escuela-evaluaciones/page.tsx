'use client';

import { Suspense } from 'react';
import PhysicalAssessmentAdmin from '../../../components/PageComponent/Products/PhysicalAssessmentAdmin';

export default function Page() {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm text-gray-700">Cargando evaluaciones…</p>}>
      <PhysicalAssessmentAdmin />
    </Suspense>
  );
}
