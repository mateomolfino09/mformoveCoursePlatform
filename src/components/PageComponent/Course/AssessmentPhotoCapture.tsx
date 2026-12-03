'use client';

import { useRef, useState } from 'react';
import AssessmentPhotoGuide from './AssessmentPhotoGuide';
import AssessmentPhotoThumb from './AssessmentPhotoThumb';
import { compressAssessmentPhoto } from '../../../lib/physicalAssessment/compressPhoto';
import { hubBodyMutedOnLight, hubEyebrowOnLight } from './courseHubTypography';

type PhotoMeta = {
  orientation: 'portrait' | 'landscape' | '';
  width: number | null;
  height: number | null;
  capturedAt: string | Date | null;
  bodySide: 'left' | 'right' | '';
  researchAllowed?: boolean;
  contentType?: string;
  size?: number | null;
};

export default function AssessmentPhotoCapture({
  slug,
  moment,
  sequence,
  testId,
  photoKey,
  photoMeta,
  onSaved,
  onCleared,
  onSkip,
}: {
  slug: string;
  moment: string;
  sequence: number;
  testId: string;
  photoKey?: string;
  photoMeta?: PhotoMeta | null;
  onSaved: (payload: { photoKey: string; photoMeta: PhotoMeta }) => void;
  onCleared?: () => void;
  onSkip: () => void;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [bodySide, setBodySide] = useState<'left' | 'right' | ''>(photoMeta?.bodySide || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  async function upload(file: File) {
    if (!bodySide) {
      setError('Elegí qué lado del cuerpo se ve (izquierdo o derecho).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const compressed = await compressAssessmentPhoto(file);
      const signRes = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sign',
          moment,
          sequence,
          testId,
          size: compressed.blob.size,
          contentType: 'image/jpeg',
        }),
      });
      const signed = await signRes.json();
      if (!signRes.ok) throw new Error(signed.error || 'No se pudo preparar la subida');
      const put = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: compressed.blob,
      });
      if (!put.ok) throw new Error('No se pudo subir la foto');
      const confirmRes = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          key: signed.key,
          moment,
          sequence,
          testId,
          size: compressed.blob.size,
          width: compressed.width,
          height: compressed.height,
          orientation: compressed.orientation,
          capturedAt: compressed.capturedAt,
          bodySide,
        }),
      });
      const confirmed = await confirmRes.json();
      if (!confirmRes.ok) throw new Error(confirmed.error || 'No se pudo confirmar la foto');
      const localPreview = URL.createObjectURL(compressed.blob);
      setPreviewUrl(localPreview);
      onSaved({ photoKey: confirmed.photoKey, photoMeta: confirmed.photoMeta });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la foto');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-[1.35rem] border border-palette-stone/20 bg-white/90 p-4">
      <div>
        <p className={hubEyebrowOnLight}>Opcional</p>
        <h3 className="mt-1 text-[17px] font-medium tracking-tight text-palette-ink">
          Sacate una foto de costado en tu posición máxima
        </h3>
        <p className={`mt-2 ${hubBodyMutedOnLight}`}>
          Sirve para comparar en la semana 12. Podés saltearla cuando quieras.
        </p>
      </div>
      {!photoKey ? <AssessmentPhotoGuide /> : null}
      <div className="grid grid-cols-2 gap-2">
        {(['left', 'right'] as const).map((side) => (
          <button
            key={side}
            type="button"
            disabled={busy || Boolean(photoKey)}
            onClick={() => setBodySide(side)}
            className={`rounded-2xl border px-3 py-3 text-[13px] transition ${
              bodySide === side
                ? 'border-palette-ink bg-palette-ink text-palette-cream'
                : 'border-palette-stone/25 bg-white text-gray-900'
            }`}
          >
            Lado {side === 'left' ? 'izquierdo' : 'derecho'}
          </button>
        ))}
      </div>
      {previewUrl || photoKey ? (
        <div className="overflow-hidden rounded-2xl border border-palette-stone/15 bg-palette-ink">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Vista previa de tu foto" className="max-h-72 w-full object-contain" />
          ) : (
            <AssessmentPhotoThumb slug={slug} photoKey={photoKey || ''} />
          )}
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-col gap-2">
        {!photoKey ? (
          <>
            <button
              type="button"
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-full border-2 border-palette-ink bg-palette-ink text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-cream disabled:opacity-50"
              onClick={() => cameraRef.current?.click()}
            >
              {busy ? 'Subiendo…' : 'Abrir cámara'}
            </button>
            <button
              type="button"
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-full border-2 border-palette-ink/25 text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-ink disabled:opacity-50"
              onClick={() => galleryRef.current?.click()}
            >
              Subir de la galería
            </button>
            <button
              type="button"
              disabled={busy}
              className="text-[13px] text-palette-stone underline underline-offset-4"
              onClick={onSkip}
            >
              Saltear foto
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            className="text-[13px] text-palette-stone underline underline-offset-4"
            onClick={async () => {
              setBusy(true);
              try {
                const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'delete', key: photoKey }),
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error || 'No se pudo borrar');
                setPreviewUrl('');
                onCleared?.();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'No se pudo borrar');
              } finally {
                setBusy(false);
              }
            }}
          >
            Cambiar o borrar foto
          </button>
        )}
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) upload(file);
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) upload(file);
        }}
      />
    </div>
  );
}
