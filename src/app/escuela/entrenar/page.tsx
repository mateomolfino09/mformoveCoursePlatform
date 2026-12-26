'use client';

import { Suspense } from 'react';
import EscuelaEntrenar from '../../../components/PageComponent/Escuela/EscuelaEntrenar';
import ModuleLibrarySkeleton from '../../../components/ModuleLibrarySkeleton';

export default function EscuelaEntrenarPage() {
  return (
    <Suspense fallback={<ModuleLibrarySkeleton />}>
      <EscuelaEntrenar />
    </Suspense>
  );
}
