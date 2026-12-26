'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import AssessmentPhotoGuide from './AssessmentPhotoGuide';
import AssessmentPhotoThumb from './AssessmentPhotoThumb';
import { compressAssessmentPhoto } from '../../../lib/physicalAssessment/compressPhoto';

type BodySide = 'left' | 'right' | '';

type PhotoMeta = {
  orientation: 'portrait' | 'landscape' | '';
  width: number | null;
  height: number | null;
  capturedAt: string | Date | null;
  bodySide: BodySide;
  researchAllowed?: boolean;
  contentType?: string;
  size?: number | null;
};

function sideLabel(side: BodySide) {
  if (side === 'left') return 'izquierdo';
  if (side === 'right') return 'derecho';
  return '';
}

function sideFromSlot(slot: string): BodySide {
  if (slot.includes('izquierda')) return 'left';
  if (slot.includes('derecha')) return 'right';
  return '';
}

function privacyLine(researchAccepted: boolean) {
  if (researchAccepted) {
    return 'Solo la ven vos y tu profe. Aceptaste que, sin tu nombre, se usen para mejorar la medición.';
  }
  return 'Solo la ven vos y tu profe.';
}

export type AssessmentPhotoCaptureHandle = {
  hasPending: () => boolean;
  confirmPending: (file?: File | null) => Promise<boolean>;
};

const AssessmentPhotoCapture = forwardRef<AssessmentPhotoCaptureHandle, {
  slug: string;
  moment: string;
  sequence: number;
  testId: string;
  slot?: string;
  required?: boolean;
  demoVideoKey?: string;
  photoKey?: string;
  photoMeta?: PhotoMeta | null;
  previousBodySide?: BodySide;
  researchAccepted?: boolean;
  onSaved: (payload: { photoKey: string; photoMeta: PhotoMeta; slot?: string }) => void;
  onPendingChange?: (file: File | null) => void;
  onCleared?: () => void;
  onSkip: () => void;
}>(function AssessmentPhotoCapture({
  slug,
  moment,
  sequence,
  testId,
  slot = '',
  required = false,
  demoVideoKey,
  photoKey,
  photoMeta,
  previousBodySide = '',
  researchAccepted = false,
  onSaved,
  onPendingChange,
  onCleared,
  onSkip,
}, ref) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const pendingUrlRef = useRef('');
  const impliedSide = sideFromSlot(slot);
  const rememberedSide = photoMeta?.bodySide || impliedSide || previousBodySide || '';
  const [changing, setChanging] = useState(false);
  const [bodySide, setBodySide] = useState<BodySide>(rememberedSide);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const pendingFileRef = useRef<File | null>(null);
  const uploadRef = useRef<(file: File) => Promise<boolean>>(async () => false);
  const [pendingUrl, setPendingUrl] = useState('');
  pendingFileRef.current = pendingFile;

  useEffect(() => {
    if (impliedSide) setBodySide(impliedSide);
  }, [impliedSide]);

  useEffect(() => {
    return () => {
      if (pendingUrlRef.current) URL.revokeObjectURL(pendingUrlRef.current);
    };
  }, []);

  function clearPending() {
    if (pendingUrlRef.current) URL.revokeObjectURL(pendingUrlRef.current);
    pendingUrlRef.current = '';
    pendingFileRef.current = null;
    setPendingUrl('');
    setPendingFile(null);
    onPendingChange?.(null);
  }

  function holdPreview(file: File) {
    if (pendingUrlRef.current) URL.revokeObjectURL(pendingUrlRef.current);
    const url = URL.createObjectURL(file);
    pendingUrlRef.current = url;
    pendingFileRef.current = file;
    setPendingFile(file);
    setPendingUrl(url);
    setError('');
    onPendingChange?.(file);
  }

  function requireSide() {
    if (bodySide) return true;
    setError(impliedSide ? 'No se pudo identificar el lado de esta toma.' : 'Elegí qué costado mira a la cámara.');
    return false;
  }

  async function upload(file: File) {
    if (!requireSide()) return false;
    setBusy(true);
    setError('');
    const previousKey = photoKey || '';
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
          slot,
          size: compressed.blob.size,
          contentType: 'image/jpeg',
        }),
      });
      const signed = await signRes.json();
      if (!signRes.ok) throw new Error(signed.error || 'No se pudo preparar la subida');
      const put = await fetch(signed.uploadUrl, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'image/jpeg' },
        body: compressed.blob,
      });
      if (!put.ok) {
        const failed = await put.json().catch(() => ({}));
        throw new Error(failed.error || 'No se pudo subir la foto');
      }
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
          slot,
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
      if (previousKey && previousKey !== confirmed.photoKey) {
        await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', key: previousKey }),
        }).catch(() => null);
      }
      const localPreview = URL.createObjectURL(compressed.blob);
      setPreviewUrl(localPreview);
      clearPending();
      setChanging(false);
      onSaved({ photoKey: confirmed.photoKey, photoMeta: confirmed.photoMeta, slot });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(!message || message === 'Load failed' || message === 'Failed to fetch'
        ? 'No se pudo subir la foto'
        : message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  uploadRef.current = upload;

  useImperativeHandle(ref, () => ({
    hasPending: () => Boolean(pendingFileRef.current),
    confirmPending: async (file) => {
      const pending = file || pendingFileRef.current;
      if (!pending) return true;
      return uploadRef.current(pending);
    },
  }));

  async function removePhoto() {
    if (!photoKey) return;
    setBusy(true);
    setError('');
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
      setChanging(false);
      onCleared?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo borrar');
    } finally {
      setBusy(false);
    }
  }

  const saved = Boolean(photoKey) && !changing;
  const sideChanged = Boolean(previousBodySide && bodySide && bodySide !== previousBodySide);

  if (saved) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center gap-3">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-palette-ink">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Foto guardada" className="h-full w-full object-cover" />
            ) : (
              <AssessmentPhotoThumb slug={slug} photoKey={photoKey || ''} className="h-16 max-h-16 object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] text-palette-cream">Foto guardada</p>
            <div className="mt-1 flex gap-4">
              <button
                type="button"
                disabled={busy}
                className="text-[13px] text-palette-cream underline underline-offset-4 disabled:opacity-50"
                onClick={() => setChanging(true)}
              >
                Cambiar
              </button>
              <button
                type="button"
                disabled={busy}
                className="text-[13px] text-palette-cream/75 underline underline-offset-4 disabled:opacity-50"
                onClick={removePhoto}
              >
                Quitar
              </button>
            </div>
          </div>
        </div>
        {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
        <p className="mt-3 text-[12px] leading-relaxed text-palette-cream/70">{privacyLine(researchAccepted)}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4">
      <AssessmentPhotoGuide testId={testId} slug={slug} demoVideoKey={demoVideoKey} slot={slot} />

      {!impliedSide ? (
        <div>
          <p className="text-[13px] font-medium text-palette-cream">¿Qué costado mira a la cámara?</p>
          {previousBodySide ? (
            <p className="mt-1 text-[12px] text-palette-cream/70">
              La vez pasada usaste el {sideLabel(previousBodySide)}.
            </p>
          ) : null}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['left', 'right'] as const).map((side) => (
              <button
                key={side}
                type="button"
                disabled={busy}
                aria-pressed={bodySide === side}
                onClick={() => setBodySide(side)}
                className={`min-h-[44px] rounded-2xl border px-3 py-2.5 text-[14px] font-medium transition ${
                  bodySide === side
                    ? 'border-palette-sage bg-palette-sage/15 text-palette-cream'
                    : 'border-white/15 bg-white/[0.03] text-palette-cream'
                }`}
              >
                {side === 'left' ? 'Izquierdo' : 'Derecho'}
              </button>
            ))}
          </div>
          {sideChanged ? (
            <p className="mt-2 text-[12px] leading-relaxed text-palette-cream/75">
              Si cambiás de costado, esta foto no se puede comparar con la anterior.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-[13px] leading-relaxed text-palette-cream/80">
          Esta toma es de la pierna {sideLabel(impliedSide)}. Fotografiá de frente.
        </p>
      )}

      {pendingUrl ? (
        <div className="space-y-3">
          <p className="text-[13px] text-palette-cream">Revisá que el encuadre sea correcto antes de confirmar.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pendingUrl} alt="Vista previa de la foto" className="w-full rounded-2xl border border-white/10 object-contain" />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-full border border-white/20 text-[13px] font-semibold text-palette-cream disabled:opacity-50"
              onClick={clearPending}
            >
              Reemplazar
            </button>
            <button
              type="button"
              disabled={busy || !pendingFile}
              className="inline-flex h-11 items-center justify-center rounded-full bg-palette-sage-cream text-[13px] font-semibold text-palette-ink disabled:opacity-50"
              onClick={() => pendingFile && upload(pendingFile)}
            >
              {busy ? 'Subiendo…' : 'Confirmar y subir'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[12px] leading-relaxed text-palette-cream/70">
            Usá la cámara del celular o una foto de la galería. Después revisá el encuadre y confirmá.
          </p>
          <button
            type="button"
            disabled={busy}
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-palette-sage-cream text-[13px] font-semibold tracking-wide text-palette-ink disabled:opacity-50"
            onClick={() => {
              if (!requireSide()) return;
              cameraRef.current?.click();
            }}
          >
            {busy ? 'Subiendo…' : 'Sacar foto'}
          </button>
          <button
            type="button"
            disabled={busy}
            className="w-full text-center text-[13px] text-palette-cream/80 underline underline-offset-4 disabled:opacity-50"
            onClick={() => {
              if (!requireSide()) return;
              galleryRef.current?.click();
            }}
          >
            o subir de la galería
          </button>
          {required ? null : (
            <button
              type="button"
              disabled={busy}
              className="w-full text-center text-[12px] text-palette-cream/70 disabled:opacity-50"
              onClick={onSkip}
            >
              Saltear foto
            </button>
          )}
        </div>
      )}

      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <p className="text-[12px] leading-relaxed text-palette-cream/70">{privacyLine(researchAccepted)}</p>

      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) holdPreview(file);
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) holdPreview(file);
        }}
      />
    </div>
  );
});

AssessmentPhotoCapture.displayName = 'AssessmentPhotoCapture';

export default AssessmentPhotoCapture;
