'use client';

/** Guía visual simple: celular de costado a ~3 m, cuerpo entero. */
export default function AssessmentPhotoGuide() {
  return (
    <div className="overflow-hidden rounded-[1.35rem] border border-palette-stone/20 bg-white p-4">
      <svg viewBox="0 0 320 160" className="mx-auto h-auto w-full max-w-sm text-palette-ink" aria-hidden>
        <rect x="8" y="20" width="120" height="120" rx="12" fill="currentColor" opacity="0.06" />
        <rect x="28" y="48" width="28" height="52" rx="8" fill="currentColor" opacity="0.18" />
        <circle cx="42" cy="40" r="8" fill="currentColor" opacity="0.22" />
        <path d="M36 100v28M48 100v28" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        <text x="68" y="140" fontSize="11" fill="currentColor" opacity="0.55" fontFamily="Montserrat, sans-serif">
          Perfil
        </text>
        <path d="M140 80h48" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" opacity="0.35" />
        <text x="152" y="72" fontSize="10" fill="currentColor" opacity="0.5" fontFamily="Montserrat, sans-serif">
          ~3 m
        </text>
        <rect x="210" y="58" width="70" height="44" rx="8" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <rect x="218" y="66" width="54" height="28" rx="3" fill="currentColor" opacity="0.12" />
        <circle cx="245" cy="80" r="5" fill="currentColor" opacity="0.35" />
        <text x="214" y="120" fontSize="11" fill="currentColor" opacity="0.55" fontFamily="Montserrat, sans-serif">
          Celular de costado
        </text>
      </svg>
      <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-palette-ink/85">
        <li>Apoyá el celular de costado, a la altura de la cadera, a unos 3 metros.</li>
        <li>Que se vea el cuerpo entero en el cuadro.</li>
        <li>Ropa ajustada y buena luz.</li>
      </ul>
    </div>
  );
}
