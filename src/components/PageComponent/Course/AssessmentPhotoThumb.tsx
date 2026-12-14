'use client';

import { useEffect, useState } from 'react';

export default function AssessmentPhotoThumb({
  slug,
  photoKey,
  className = '',
  onOpen,
}: {
  slug: string;
  photoKey: string;
  className?: string;
  onOpen?: (url: string) => void;
}) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);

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

  if (failed) {
    return <p className="px-4 py-10 text-center text-xs text-palette-cream/70">No se pudo abrir la foto</p>;
  }
  if (!url) {
    return <p className="px-4 py-10 text-center text-xs text-palette-cream/70">Cargando foto…</p>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Foto de la evaluación" className={`max-h-72 w-full object-contain ${className}`} />
  );
  if (!onOpen) return image;
  return (
    <button type="button" className="block w-full" onClick={() => onOpen(url)} aria-label="Ver foto grande">
      {image}
    </button>
  );
}
