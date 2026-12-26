'use client';

import { useEffect, useState } from 'react';

function showFirstFrame(video: HTMLVideoElement) {
  const paint = () => {
    try {
      if (video.currentTime < 0.05) video.currentTime = 0.1;
    } catch {
      // Algunos navegadores bloquean el seek hasta que el video está listo.
    }
  };
  if (video.readyState >= 1) paint();
  else video.addEventListener('loadedmetadata', paint, { once: true });
}

export default function AssessmentEvidencePlayer({
  src,
  className = 'w-full rounded-xl bg-black',
}: {
  src: string;
  className?: string;
}) {
  return (
    <video
      src={src}
      controls
      playsInline
      preload="metadata"
      className={className}
      onLoadedMetadata={(event) => showFirstFrame(event.currentTarget)}
    />
  );
}

export function AssessmentSavedVideo({
  slug,
  videoKey,
  className,
}: {
  slug: string;
  videoKey: string;
  className?: string;
}) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/evidencia?key=${encodeURIComponent(videoKey)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir el video');
        if (!cancelled) setUrl(json.url || '');
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudo abrir el video');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, videoKey]);
  if (error) return <p className="mt-2 text-[13px] text-red-300">{error}</p>;
  if (!url) return <p className="mt-2 text-[13px] text-palette-cream/60">Cargando preview del video…</p>;
  return <AssessmentEvidencePlayer src={url} className={className} />;
}
