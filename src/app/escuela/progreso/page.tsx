'use client';

import { Suspense } from 'react';
import PhysicalAssessmentProgress from '../../../components/PageComponent/Course/PhysicalAssessmentProgress';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';

export default function EscuelaProgresoPage() {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-sm text-palette-cream">Cargando…</p>}>
      <PhysicalAssessmentProgress slug={CUERPO_AUTONOMO_COURSE_SLUG} />
    </Suspense>
  );
}
