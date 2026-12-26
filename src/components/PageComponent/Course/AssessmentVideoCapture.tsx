'use client';

import { useEffect, useRef, useState } from 'react';
import AssessmentEvidencePlayer from './AssessmentEvidencePlayer';

const MAX_BYTES = 80 * 1024 * 1024;

function videoHint(testId: string, guide?: string) {
  if (guide) return guide;
  if (testId === 'flexiones') {
    return 'Video lateral de la serie completa. Celular en vertical, a la altura de la cadera, a unos 3 metros. Que entre el cuerpo entero de principio a fin.';
  }
  if (testId === 'barra') {
    return 'Video de la suspensión completa. Que se vean el cuerpo entero y la barra, desde que te colgás hasta que soltás.';
  }
  if (testId === 'silla') {
    return 'Video lateral de los 30 segundos. Que se vean la silla y el cuerpo entero.';
  }
  if (testId === 'saltos') {
    return 'Video lateral continuo de 40 segundos. Celular en vertical, a la altura de la cadera, a unos 3 metros. Que entren cabeza, pies y el salto completo.';
  }
  if (testId === 'secuencia') {
    return 'Video de frente con las tres ejecuciones completas. Celular en vertical, a unos 3 metros y a la altura del pecho. Que entre el cuerpo entero de principio a fin.';
  }
  return 'Grabá el video con el cuerpo entero. MP4 o MOV, hasta 80 MB.';
}

export default function AssessmentVideoCapture({
  slug,
  moment,
  sequence,
  testId,
  videoKey,
  guide,
  onSaved,
}: {
  slug: string;
  moment: string;
  sequence: number;
  testId: string;
  videoKey?: string;
  guide?: string;
  onSaved: (videoKey: string) => void;
}) {
  const recordRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  async function upload(file: File) {
    const name = file.name.toLowerCase();
    const type = (file.type || '').toLowerCase();
    if (type && type !== 'video/mp4' && type !== 'video/quicktime' && !name.endsWith('.mp4') && !name.endsWith('.mov')) {
      setError('El video tiene que ser MP4 o MOV.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('El video supera el máximo de 80 MB.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const signRes = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/evidencia`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sign',
          moment,
          sequence,
          testId,
          size: file.size,
          contentType: file.type || 'video/mp4',
          fileName: file.name,
        }),
      });
      const signed = await signRes.json();
      if (!signRes.ok) throw new Error(signed.error || 'No se pudo preparar la subida');
      const put = await fetch(signed.uploadUrl, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': signed.contentType || 'video/mp4' },
        body: file,
      });
      if (!put.ok) throw new Error('No se pudo subir el video');
      const confirmRes = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/evidencia`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          key: signed.key,
          moment,
          sequence,
          testId,
        }),
      });
      const confirmed = await confirmRes.json();
      if (!confirmRes.ok) throw new Error(confirmed.error || 'No se pudo guardar el video');
      setPreviewUrl(URL.createObjectURL(file));
      onSaved(confirmed.videoKey || signed.key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir el video');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!videoKey || previewUrl) return;
    let cancelled = false;
    fetch(
      `/api/curso/${encodeURIComponent(slug)}/evaluacion/evidencia?key=${encodeURIComponent(videoKey)}`,
      { credentials: 'include', cache: 'no-store' }
    )
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir el video');
        if (!cancelled && json.url) setPreviewUrl(json.url);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudo abrir el video');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, videoKey, previewUrl]);

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-[14px] text-palette-cream">
        Cargar video
      </p>
      <p className="text-[13px] leading-relaxed text-palette-cream/75">{videoHint(testId, guide)}</p>
      <p className="text-[12px] leading-relaxed text-palette-cream/65">
        MP4 o MOV, hasta 80 MB. Si el celular no deja grabar desde el navegador, subí el archivo desde la galería.
      </p>
      {previewUrl ? (
        <AssessmentEvidencePlayer src={previewUrl} />
      ) : videoKey ? (
        <p className="text-[13px] text-palette-cream/70">Cargando preview del video…</p>
      ) : null}
      <button
        type="button"
        disabled={busy}
        className="w-full rounded-2xl border border-white/20 bg-white/[0.08] px-4 py-3 text-[14px] text-palette-cream disabled:opacity-50"
        onClick={() => recordRef.current?.click()}
      >
        {busy ? 'Subiendo…' : videoKey ? 'Grabar de nuevo' : 'Grabar video'}
      </button>
      <button
        type="button"
        disabled={busy}
        className="w-full text-center text-[13px] text-palette-cream/80 underline underline-offset-4 disabled:opacity-50"
        onClick={() => fileRef.current?.click()}
      >
        o subir un video de la galería
      </button>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <input
        ref={recordRef}
        type="file"
        accept="video/mp4,video/quicktime,video/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) upload(file);
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="video/mp4,video/quicktime,.mp4,.mov"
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
