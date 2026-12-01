'use client';

import { useEffect, useRef, useState } from 'react';

export default function AssessmentClip({
  slug,
  videoKey,
  mode,
}: {
  slug: string;
  videoKey: string;
  mode: 'full' | 'preview';
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(mode === 'full');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'full' || !box.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setVisible(true);
    }, { rootMargin: '160px' });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [mode]);

  useEffect(() => {
    if (!visible || !videoKey) return undefined;
    let cancelled = false;
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/video?key=${encodeURIComponent(videoKey)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.url) setUrl(data.url);
        else setError('No se pudo abrir el video');
      })
      .catch(() => {
        if (!cancelled) setError('No se pudo abrir el video');
      });
    return () => {
      cancelled = true;
    };
  }, [visible, videoKey, slug]);

  return (
    <div ref={box} className="relative aspect-video w-full overflow-hidden rounded-xl bg-palette-ink">
      {url && mode === 'preview' ? (
        <video src={url} muted loop autoPlay playsInline preload="none" className="h-full w-full object-contain" />
      ) : null}
      {url && mode === 'full' ? (
        <video ref={video} src={url} controls playsInline className="h-full w-full bg-black" />
      ) : null}
      {!url && !error ? <p className="absolute inset-0 flex items-center justify-center text-xs text-palette-cream/70">Cargando video…</p> : null}
      {error ? <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-palette-cream/80">{error}</p> : null}
    </div>
  );
}
