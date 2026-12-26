'use client';

import { useEffect, useState } from 'react';

const KNOWN_POSES = new Set(['plegado', 'sentadilla', 'hombros', 'cadera']);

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

function guideLines(testId: string, slot = '') {
  if (testId === 'cadera') {
    const movement = slot.includes('interna') ? 'hacia adentro' : slot.includes('externa') ? 'hacia afuera' : 'en la posición';
    return [
      'Fotografiar de frente a la pierna, con el celular a la altura de la rodilla.',
      'Que se vean muslo, rodilla y pie. La pelvis queda quieta.',
      `Esta toma es la rotación ${movement}. No hace falta llegar a un ángulo ideal.`,
      'Si estás solo, apoyá el celular y usá el temporizador antes de acomodarte.',
    ];
  }
  if (testId === 'hombros') {
    return [
      'Fotografiar de costado, con el celular en vertical a la altura del hombro.',
      'Que se vean cadera, hombro y muñeca.',
      'Quedate en la altura que llegues, sin forzar la zona lumbar.',
      'Si estás solo, apoyá el celular y usá el temporizador.',
    ];
  }
  if (testId === 'sentadilla') {
    return [
      'Fotografiar de costado, a unos 3 metros y a la altura de la cadera.',
      'Que se vean talones, rodillas y cadera en el punto más bajo.',
      'Sostené la posición que te salga, sin corregirla para la foto.',
      'Si estás solo, apoyá el celular y usá el temporizador.',
    ];
  }
  return [
    'Fotografiar de costado, con el celular en vertical a la altura de la cadera y a unos 3 metros.',
    'Que entre el cuerpo entero, de la cabeza a los pies.',
    'Quedate en la posición a la que llegues, sin rebotar.',
    'Si estás solo, apoyá el celular y usá el temporizador para llegar a la postura.',
  ];
}

export default function AssessmentPhotoGuide({
  testId,
  slug,
  demoVideoKey,
  slot = '',
}: {
  testId: string;
  slug: string;
  demoVideoKey?: string;
  slot?: string;
}) {
  const illustrated = KNOWN_POSES.has(testId);

  if (illustrated) {
    const lines = testId === 'hombros'
      ? [
          'Ponete de costado. El celular, en vertical, a la altura del hombro.',
          'Que se vean cadera, hombro y muñeca. Sacá la foto con la cámara del celular o elegila de la galería.',
        ]
      : [
          'Mismo encuadre que el ejemplo. Sacá la foto con la cámara del celular o elegila de la galería.',
        ];
    return (
      <div className="space-y-1.5">
        {lines.map((line) => (
          <p key={line} className="text-[13px] leading-relaxed text-palette-cream/80">{line}</p>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {demoVideoKey ? (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-palette-ink">
          <DemoFrame slug={slug} videoKey={demoVideoKey} />
          <p className="px-3 py-2 text-center text-[12px] text-palette-cream/70">Cuadro del video, vista de perfil</p>
        </div>
      ) : null}
      <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-palette-cream/80">
        {guideLines(testId, slot).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </div>
  );
}
