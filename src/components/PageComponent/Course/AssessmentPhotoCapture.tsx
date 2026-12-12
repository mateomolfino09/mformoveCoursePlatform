'use client';

import { useEffect, useRef, useState } from 'react';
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

function privacyLine(researchAccepted: boolean) {
  if (researchAccepted) {
    return 'Solo la ven vos y tu profe. Aceptaste que, sin tu nombre, se usen para mejorar la medición.';
  }
  return 'Solo la ven vos y tu profe.';
}

export default function AssessmentPhotoCapture({
  slug,
  moment,
  sequence,
  testId,
  demoVideoKey,
  photoKey,
  photoMeta,
  previousBodySide = '',
  researchAccepted = false,
  onSaved,
  onCleared,
  onSkip,
}: {
  slug: string;
  moment: string;
  sequence: number;
  testId: string;
  demoVideoKey?: string;
  photoKey?: string;
  photoMeta?: PhotoMeta | null;
  previousBodySide?: BodySide;
  researchAccepted?: boolean;
  onSaved: (payload: { photoKey: string; photoMeta: PhotoMeta }) => void;
  onCleared?: () => void;
  onSkip: () => void;
}) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const assistedRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const rememberedSide = photoMeta?.bodySide || previousBodySide || '';
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [bodySide, setBodySide] = useState<BodySide>(rememberedSide);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [timedCamera, setTimedCamera] = useState(false);

  useEffect(() => {
    setTimedCamera(Boolean(navigator.mediaDevices?.getUserMedia));
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  useEffect(() => {
    if (!cameraOn || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => null);
  }, [cameraOn]);

  function stopCamera() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
    setCountdown(null);
  }

  async function upload(file: File) {
    if (!bodySide) {
      setError('Elegí qué costado mira a la cámara.');
      return;
    }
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
      setChanging(false);
      setOpen(false);
      onSaved({ photoKey: confirmed.photoKey, photoMeta: confirmed.photoMeta });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la foto');
    } finally {
      setBusy(false);
    }
  }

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

  function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setError('La cámara todavía no está lista.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      setError('No se pudo sacar la foto.');
      return;
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        stopCamera();
        if (!blob) {
          setError('No se pudo sacar la foto.');
          return;
        }
        upload(new File([blob], 'evaluacion.jpg', { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.9
    );
  }

  async function startTimedCamera() {
    if (!bodySide) {
      setError('Elegí qué costado mira a la cámara.');
      return;
    }
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setTimedCamera(false);
      assistedRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      setCameraOn(true);
      setCountdown(10);
      let left = 10;
      timerRef.current = window.setInterval(() => {
        left -= 1;
        if (left <= 0) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          timerRef.current = null;
          setCountdown(0);
          captureFrame();
          return;
        }
        setCountdown(left);
      }, 1000);
    } catch {
      setTimedCamera(false);
      setError('No se pudo abrir la cámara con temporizador. Pedile a alguien que te saque la foto.');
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
                onClick={() => {
                  setChanging(true);
                  setOpen(true);
                }}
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
    <div className="rounded-2xl border border-white/10 bg-white/[0.04]">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left"
        onClick={() => setOpen((current) => !current)}
      >
        <span>
          <span className="block text-[15px] font-medium text-palette-cream">Sumar foto (opcional)</span>
          <span className="mt-1 block text-[12px] leading-relaxed text-palette-cream/70">
            Para comparar tu postura en la próxima evaluación
          </span>
        </span>
        <span className="mt-1 text-[18px] leading-none text-palette-cream/70" aria-hidden>
          {open ? '–' : '+'}
        </span>
      </button>

      {open ? (
        <div className="space-y-4 border-t border-white/10 px-4 py-4">
          <p className="text-[13px] leading-relaxed text-palette-cream/75">
            Sirve para compararla en tu próxima evaluación.
          </p>
          <AssessmentPhotoGuide testId={testId} slug={slug} demoVideoKey={demoVideoKey} />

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
                  disabled={busy || cameraOn}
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
                Si cambiás de costado, esta foto no se puede comparar con la anterior, ni tampoco los ángulos.
              </p>
            ) : null}
          </div>

          <p className="text-[13px] leading-relaxed text-palette-cream/80">
            Pedile a alguien que te la saque. Si estás solo, la cámara cuenta 10 segundos para que llegues a la posición.
          </p>

          {cameraOn ? (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-palette-ink">
                <video ref={videoRef} muted playsInline className="aspect-[3/4] w-full object-cover" />
                <p className="absolute inset-x-0 top-3 text-center text-4xl font-medium tabular-nums text-palette-cream">
                  {countdown ?? 10}
                </p>
              </div>
              <button
                type="button"
                className="text-[13px] text-palette-cream/75 underline underline-offset-4"
                onClick={stopCamera}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-palette-sage-cream text-[13px] font-semibold tracking-wide text-palette-ink disabled:opacity-50"
                onClick={() => {
                  if (timedCamera) startTimedCamera();
                  else assistedRef.current?.click();
                }}
              >
                {busy ? 'Subiendo…' : timedCamera ? 'Sacar foto' : 'Pedile a alguien que te la saque'}
              </button>
              {!timedCamera ? (
                <p className="text-[12px] leading-relaxed text-palette-cream/70">
                  Este navegador no deja usar la cámara con temporizador. La otra persona saca la foto desde este celular.
                </p>
              ) : null}
              <button
                type="button"
                disabled={busy}
                className="w-full text-center text-[13px] text-palette-cream/80 underline underline-offset-4 disabled:opacity-50"
                onClick={() => galleryRef.current?.click()}
              >
                o subir de la galería
              </button>
              <button
                type="button"
                disabled={busy}
                className="w-full text-center text-[13px] text-palette-cream/65 underline underline-offset-4 disabled:opacity-50"
                onClick={onSkip}
              >
                Saltear
              </button>
            </div>
          )}

          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <p className="text-[12px] leading-relaxed text-palette-cream/70">{privacyLine(researchAccepted)}</p>
        </div>
      ) : null}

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
      <input
        ref={assistedRef}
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
    </div>
  );
}
