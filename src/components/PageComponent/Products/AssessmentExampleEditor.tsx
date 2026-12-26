'use client';

import AssessmentComparisonEditor from './AssessmentComparisonEditor';

type AngleDef = { id: string; name: string; points: string[]; unit?: string };
type Landmarks = Record<string, { points?: { id: string; x: number; y: number }[]; side?: string; confidence?: number; imageWidth?: number; imageHeight?: number } | undefined>;
type Test = {
  id: string;
  name: string;
  photoEnabled?: boolean;
  demoVideoKey?: string;
  previewVideoKey?: string;
  demoVideoKeyAlt?: string;
  previewVideoKeyAlt?: string;
  exampleImage?: string;
  exampleBeforeImage?: string;
  exampleAfterImage?: string;
  exampleBeforeImageAlt?: string;
  exampleAfterImageAlt?: string;
  exampleBeforeLandmarks?: Landmarks;
  exampleAfterLandmarks?: Landmarks;
  exampleBeforeLandmarksAlt?: Landmarks;
  exampleAfterLandmarksAlt?: Landmarks;
  exampleBeforeAngles?: Record<string, number>;
  exampleAfterAngles?: Record<string, number>;
  exampleBeforeAnglesAlt?: Record<string, number>;
  exampleAfterAnglesAlt?: Record<string, number>;
  angles?: AngleDef[];
};

function firstAngle(test: Test) {
  return (test.angles || []).find((angle) => angle.unit === 'degrees' && (angle.points || []).length === 3) || null;
}

export default function AssessmentExampleEditor({
  test,
  productId,
  onSaved,
  onError,
}: {
  test: Test;
  productId: string;
  onPatch?: (patch: Partial<Test>) => void;
  onSaved: (definition: unknown) => void;
  onError: (message: string) => void;
}) {
  const videos = [
    test.demoVideoKey ? { key: test.demoVideoKey, label: `${test.name} · video completo` } : null,
    test.previewVideoKey ? { key: test.previewVideoKey, label: `${test.name} · preview` } : null,
    test.demoVideoKeyAlt ? { key: test.demoVideoKeyAlt, label: `${test.name} · video completo 2` } : null,
    test.previewVideoKeyAlt ? { key: test.previewVideoKeyAlt, label: `${test.name} · preview 2` } : null,
  ].filter(Boolean) as { key: string; label: string }[];

  const refresh = async () => {
    const res = await fetch(`/api/admin/physical-assessment?productId=${encodeURIComponent(productId)}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(json.error || 'No se pudo actualizar el ejemplo');
      return;
    }
    onSaved(json.definition);
  };

  return (
    <div className="space-y-4">
      <AssessmentComparisonEditor
        title={test.id === 'cadera' ? 'Así se ve · rotación interna' : 'Así se ve · imágenes de ejemplo'}
        hint="Estas fotos las ve el alumno en la evaluación. No generan resultados de alumnos. Podés subir una foto o capturar un fotograma, y medir con el goniómetro."
        productId={productId}
        scope="example"
        testId={test.id}
        videos={videos}
        beforeKey={test.exampleBeforeImage || test.exampleImage}
        afterKey={test.exampleAfterImage}
        beforeLandmarks={test.exampleBeforeLandmarks}
        afterLandmarks={test.exampleAfterLandmarks}
        beforeAngles={test.exampleBeforeAngles}
        afterAngles={test.exampleAfterAngles}
        angleDef={firstAngle(test)}
        onChanged={refresh}
        onError={onError}
      />
      {test.id === 'cadera' ? (
        <AssessmentComparisonEditor
          title="Así se ve · rotación externa"
          hint="Estas fotos las ve el alumno cuando elige Rotación externa."
          productId={productId}
          scope="example"
          testId={test.id}
          clip="alt"
          videos={videos}
          beforeKey={test.exampleBeforeImageAlt}
          afterKey={test.exampleAfterImageAlt}
          beforeLandmarks={test.exampleBeforeLandmarksAlt}
          afterLandmarks={test.exampleAfterLandmarksAlt}
          beforeAngles={test.exampleBeforeAnglesAlt}
          afterAngles={test.exampleAfterAnglesAlt}
          angleDef={firstAngle(test)}
          onChanged={refresh}
          onError={onError}
        />
      ) : null}
    </div>
  );
}
