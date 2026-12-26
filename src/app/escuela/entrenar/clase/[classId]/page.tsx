import { Suspense } from 'react';
import EscuelaEntrenarClassPractice from '../../../../../components/PageComponent/Escuela/EscuelaEntrenarClassPractice';

export default function EscuelaEntrenarClasePage({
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
      <EscuelaEntrenarClassPractice classId={params.classId} />
    </Suspense>
  );
}
