'use client';

import { useState } from 'react';
import { hubBodyMuted, hubEyebrow, hubSectionTitle } from './courseHubTypography';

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
    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className={hubEyebrow}>Fotos opcionales</p>
      <h3 className={hubSectionTitle}>Antes de sacar la foto</h3>
      <p className={hubBodyMuted}>
        En algunas pruebas podés guardar una foto de costado para comparar después. Nunca es obligatoria.
      </p>
      <label className="flex items-start gap-3 text-[14px] text-palette-cream">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 rounded border-white/30 bg-palette-ink text-palette-sage accent-palette-sage"
          checked={privacy}
          onChange={(event) => setPrivacy(event.target.checked)}
        />
        <span>Tus fotos se guardan privadas: solo las ves vos y tu profe.</span>
      </label>
      <label className="flex items-start gap-3 text-[14px] text-palette-cream">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 rounded border-white/30 bg-palette-ink text-palette-sage accent-palette-sage"
          checked={research}
          disabled={!privacy}
          onChange={(event) => setResearch(event.target.checked)}
        />
        <span>Acepto que mis fotos, sin mi nombre, se usen para mejorar la medición. (Opcional)</span>
      </label>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={saving}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-palette-sage-cream px-5 text-[13px] font-semibold tracking-wide text-palette-ink disabled:opacity-50"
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
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-white/20 px-5 text-[13px] font-semibold tracking-wide text-palette-cream disabled:opacity-50"
          onClick={() => onSkip()}
        >
          Seguir sin fotos
        </button>
      </div>
    </div>
  );
}
