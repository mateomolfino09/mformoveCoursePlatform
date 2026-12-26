'use client';

import { useEffect, useRef, useState } from 'react';

const signedUrlCache = new Map<string, { url: string; exp: number }>();

function rememberUrl(videoKey: string, url: string) {
  signedUrlCache.set(videoKey, { url, exp: Date.now() + 45 * 60 * 1000 });
}

function rememberedUrl(videoKey: string) {
  const hit = signedUrlCache.get(videoKey);
  if (!hit || hit.exp <= Date.now()) return '';
  return hit.url;
}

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
  const [visible, setVisible] = useState(mode === 'full');
  const [url, setUrl] = useState(() => rememberedUrl(videoKey));
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (mode === 'full' || !box.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setVisible(true);
    }, { rootMargin: '240px' });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [mode]);

  useEffect(() => {
    if (!visible || !videoKey) return undefined;
    const cached = rememberedUrl(videoKey);
    if (cached) {
      setUrl(cached);
      setError('');
      return undefined;
    }
    let cancelled = false;
    setError('');
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/video?key=${encodeURIComponent(videoKey)}`, {
      credentials: 'include',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.url) {
          rememberUrl(videoKey, data.url);
          setUrl(data.url);
        } else setError('No se pudo abrir el video');
      })
      .catch(() => {
        if (!cancelled) setError('No se pudo abrir el video');
      });
    return () => {
      cancelled = true;
    };
  }, [visible, videoKey, slug]);

  return (
    <div
      ref={box}
      className="relative aspect-video w-full overflow-hidden rounded-[1.35rem] border border-palette-stone/15 bg-black shadow-[0_18px_40px_-28px_rgba(20,20,17,0.55)]"
    >
      {url ? (
        <video
          key={url}
          src={url}
          muted={mode === 'preview'}
          loop={mode === 'preview'}
          autoPlay={mode === 'preview'}
          controls={mode === 'full'}
          playsInline
          preload="auto"
          onLoadedData={() => setReady(true)}
          className="h-full w-full bg-black object-contain"
        />
      ) : null}
      {!url && !error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-palette-cream/25 border-t-palette-sage-cream" aria-hidden />
          <p className="text-[11px] uppercase tracking-[0.16em] text-palette-cream/55">Cargando video</p>
        </div>
      ) : null}
      {error ? (
        <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-[13px] text-palette-cream/80">
          {error}
        </p>
      ) : null}
      {mode === 'preview' && url && ready ? (
        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-palette-ink/70 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-palette-cream/90">
          Vista previa
        </span>
      ) : null}
    </div>
  );
}
