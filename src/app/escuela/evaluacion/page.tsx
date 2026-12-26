'use client';

import { Suspense } from 'react';
import PhysicalAssessmentFlow from '../../../components/PageComponent/Course/PhysicalAssessmentFlow';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';

export default function EscuelaEvaluacionPage() {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-sm text-palette-cream">Cargando…</p>}>
      <PhysicalAssessmentFlow slug={CUERPO_AUTONOMO_COURSE_SLUG} />
    </Suspense>
  );
}
