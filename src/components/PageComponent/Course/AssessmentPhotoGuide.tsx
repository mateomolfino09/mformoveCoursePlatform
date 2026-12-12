'use client';

import { useEffect, useState } from 'react';

const KNOWN_POSES = new Set(['plegado', 'sentadilla', 'hombros']);

function PoseFigure({ testId }: { testId: string }) {
  if (testId === 'plegado') {
    return (
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="128" cy="78" r="9" />
        <path d="M118 84c-18 4-36 10-52 22" />
        <path d="M78 112v42" />
        <path d="M66 154h28" />
        <path d="M104 96c-8 16-10 32-8 48" />
        <path d="M96 144c-2 6 2 10 8 10" />
      </g>
    );
  }
  if (testId === 'sentadilla') {
    return (
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="92" cy="46" r="9" />
        <path d="M94 56c4 18 2 32-4 44" />
        <path d="M90 100h36" />
        <path d="M126 100v28" />
        <path d="M112 128h30" />
        <path d="M96 68c16 2 28 0 36-8" />
      </g>
    );
  }
  if (testId === 'hombros') {
    return (
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M58 24v132" opacity="0.45" />
        <circle cx="84" cy="52" r="9" />
        <path d="M84 62v54" />
        <path d="M84 74c2-22 4-38 4-52" />
        <path d="M88 22v-8" />
        <path d="M84 116v38" />
        <path d="M72 154h28" />
      </g>
    );
  }
  return (
    <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="88" cy="42" r="9" />
      <path d="M88 52v48" />
      <path d="M88 64c12 10 18 18 20 28" />
      <path d="M88 100v54" />
      <path d="M76 154h26" />
    </g>
  );
}

function DemoFrame({ slug, videoKey }: { slug: string; videoKey: string }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUrl('');
    setFailed(false);
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/video?key=${encodeURIComponent(videoKey)}`, {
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
  }, [slug, videoKey]);

  if (failed || !url) {
    return (
      <div className="flex h-36 items-center justify-center text-[12px] text-palette-cream/70">
        {failed ? 'Posición de perfil' : 'Cargando la posición…'}
      </div>
    );
  }

  return (
    <video
      src={url}
      muted
      playsInline
      preload="auto"
      className="h-36 w-full object-contain"
      onLoadedMetadata={(event) => {
        const video = event.currentTarget;
        const duration = video.duration;
        video.currentTime = Number.isFinite(duration) && duration > 1 ? Math.min(duration * 0.6, duration - 0.15) : 0;
      }}
      onSeeked={(event) => event.currentTarget.pause()}
    />
  );
}

export default function AssessmentPhotoGuide({
  testId,
  slug,
  demoVideoKey,
}: {
  testId: string;
  slug: string;
  demoVideoKey?: string;
}) {
  const illustrated = KNOWN_POSES.has(testId);

  return (
    <div className="space-y-3">
      {illustrated ? (
        <svg viewBox="0 0 360 188" className="h-auto w-full text-palette-cream" aria-hidden>
          <PoseFigure testId={testId} />
          <text x="92" y="176" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.75" fontFamily="Montserrat, sans-serif">
            Posición de perfil
          </text>
          <path d="M168 92h52" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <text x="194" y="82" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.7" fontFamily="Montserrat, sans-serif">
            ~3 m
          </text>
          <rect x="236" y="48" width="52" height="88" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
          <rect x="244" y="58" width="36" height="62" rx="3" fill="currentColor" opacity="0.12" />
          <circle cx="262" cy="126" r="3.5" fill="currentColor" opacity="0.55" />
          <text x="262" y="176" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.75" fontFamily="Montserrat, sans-serif">
            Celular en vertical
          </text>
        </svg>
      ) : demoVideoKey ? (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-palette-ink">
          <DemoFrame slug={slug} videoKey={demoVideoKey} />
          <p className="px-3 py-2 text-center text-[12px] text-palette-cream/70">Cuadro del video, vista de perfil</p>
        </div>
      ) : null}
      <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-palette-cream/80">
        <li>Celular en vertical, apoyado a la altura de la cadera, a unos 3 metros, mirando tu costado.</li>
        <li>Que entre el cuerpo entero.</li>
        <li>Ropa que deje ver la postura, y buena luz.</li>
      </ol>
    </div>
  );
}
