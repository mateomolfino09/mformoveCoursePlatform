'use client';

import { useEffect, useRef, useState } from 'react';

export default function TrainingClip({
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
    if (mode === 'full') return undefined;
    const node = box.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setVisible(true);
    }, { rootMargin: '160px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [mode, videoKey]);

  useEffect(() => {
    if (!visible || !videoKey) return undefined;
    let cancelled = false;
    setUrl('');
    setError('');
    fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento/video?key=${encodeURIComponent(videoKey)}`, {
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

  function repeat() {
    const node = video.current;
    if (!node) return;
    node.currentTime = 0;
    node.play().catch(() => undefined);
  }

  return (
    <div ref={box} className="relative h-full w-full bg-black">
      {url && mode === 'preview' ? (
        <video src={url} muted loop autoPlay playsInline preload="none" className="h-full w-full object-contain" />
      ) : null}
      {url && mode === 'full' ? (
        <>
          <video ref={video} src={url} controls playsInline preload="metadata" className="h-full w-full bg-black" />
          <button type="button" onClick={repeat} className="absolute bottom-14 right-3 rounded-full bg-palette-cream px-3 py-1.5 text-xs font-medium text-palette-ink">
            Repetir
          </button>
        </>
      ) : null}
      {!url && !error ? <p className="absolute inset-0 flex items-center justify-center text-xs text-palette-cream/50">Cargando video…</p> : null}
      {error ? <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-palette-cream/70">{error}</p> : null}
    </div>
  );
}
