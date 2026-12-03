'use client';

import { useState } from 'react';
import { hubBodyMutedOnLight, hubEyebrowOnLight, hubSectionTitleOnLight } from './courseHubTypography';

export default function AssessmentPhotoConsent({
  onAccept,
  onSkip,
  saving,
}: {
  onAccept: (research: boolean) => Promise<void> | void;
  onSkip: () => Promise<void> | void;
  saving?: boolean;
}) {
  const [privacy, setPrivacy] = useState(false);
  const [research, setResearch] = useState(false);
  const [error, setError] = useState('');

  return (
    <div className="space-y-4 rounded-[1.35rem] border border-palette-stone/20 bg-white p-4 shadow-[0_12px_30px_-22px_rgba(20,20,17,0.4)]">
      <p className={hubEyebrowOnLight}>Fotos opcionales</p>
      <h3 className={hubSectionTitleOnLight}>Antes de sacar la foto</h3>
      <p className={hubBodyMutedOnLight}>
        En algunas pruebas podés guardar una foto de costado para comparar después. Nunca es obligatoria.
      </p>
      <label className="flex items-start gap-3 text-[14px] text-gray-900">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 rounded border-palette-stone/40 bg-white text-palette-ink"
          checked={privacy}
          onChange={(event) => setPrivacy(event.target.checked)}
        />
        <span>Tus fotos se guardan privadas: solo las ves vos y tu profe.</span>
      </label>
      <label className="flex items-start gap-3 text-[14px] text-gray-900">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 rounded border-palette-stone/40 bg-white text-palette-ink"
          checked={research}
          disabled={!privacy}
          onChange={(event) => setResearch(event.target.checked)}
        />
        <span>Acepto que mis fotos, sin mi nombre, se usen para mejorar la medición. (Opcional)</span>
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={saving}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full border-2 border-palette-ink bg-palette-ink text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-cream disabled:opacity-50"
          onClick={async () => {
            if (!privacy) {
              setError('Para guardar fotos tenés que aceptar la casilla de privacidad.');
              return;
            }
            setError('');
            await onAccept(research);
          }}
        >
          Continuar
        </button>
        <button
          type="button"
          disabled={saving}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full border-2 border-palette-ink/20 text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-ink disabled:opacity-50"
          onClick={() => onSkip()}
        >
          Seguir sin fotos
        </button>
      </div>
    </div>
  );
}
