import { Suspense } from 'react';
import CourseClassPractice from '../../../../../../components/PageComponent/Course/CourseClassPractice';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../../../constants/mentorshipCuerpoAutonomoDiscount';

export default function EscuelaCuerpoAutonomoClasePage({
  params,
}: {
  params: { classId: string };
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-palette-ink flex items-center justify-center text-palette-cream">
          Cargando clase...
        </div>
      }
    >
      <CourseClassPractice slug={CUERPO_AUTONOMO_COURSE_SLUG} classId={params.classId} />
    </Suspense>
  );
}
