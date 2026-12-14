'use client';

import PhysicalAssessmentAdmin from '../../../../../components/PageComponent/Products/PhysicalAssessmentAdmin';

export default function Page({ params }: { params: { id: string } }) {
  return <PhysicalAssessmentAdmin productId={params.id} />;
}
