'use client';

import { useEffect, useRef, useState } from 'react';
import GoniometerOverlay, { type GoniometerPoint } from './GoniometerOverlay';

export default function GoniometerPhoto({
  slug,
  photoKey,
  points,
  angle,
  onOpen,
}: {
  slug: string;
  photoKey: string;
  points: GoniometerPoint[] | null;
  angle?: number | null;
  onOpen?: (url: string) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [media, setMedia] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!photoKey) return undefined;
    let cancelled = false;
    setUrl('');
    setFailed(false);
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto?key=${encodeURIComponent(photoKey)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.url) setUrl(data.url);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, photoKey]);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setFrame({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [url]);

  if (failed) return <p className="px-4 py-10 text-center text-xs text-palette-cream/70">No se pudo abrir la foto</p>;
  if (!url) return <p className="px-4 py-10 text-center text-xs text-palette-cream/70">Cargando foto…</p>;

  const image = (
    <div ref={frameRef} className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt="Foto de la evaluación"
        className="max-h-72 w-full object-contain"
        onLoad={(event) => {
          setMedia({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight });
          const rect = frameRef.current?.getBoundingClientRect();
          if (rect) setFrame({ width: rect.width, height: rect.height });
        }}
      />
      <GoniometerOverlay
        points={points}
        mediaWidth={media.width}
        mediaHeight={media.height}
        frameWidth={frame.width}
        frameHeight={frame.height}
        angle={angle}
      />
    </div>
  );
  if (!onOpen) return image;
  return (
    <button type="button" className="block w-full" onClick={() => onOpen(url)} aria-label="Ver foto grande">
      {image}
    </button>
  );
}
