'use client';

import { LockClosedIcon } from '@heroicons/react/24/outline';
import { hubBody, hubPrimaryCta, hubSectionTitle } from '../Course/courseHubTypography';

type Props = {
  open: boolean;
  message: string;
  onClose: () => void;
};

export default function EscuelaClasesCerradasDialog({ open, message, onClose }: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[280] flex items-center justify-center bg-palette-ink/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="escuela-clases-cerradas-titulo"
    >
      <div className="w-full max-w-md rounded-[1.75rem] border border-white/10 bg-[#1a1a17] p-6 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] md:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-palette-cream">
          <LockClosedIcon className="h-6 w-6" aria-hidden />
        </div>
        <h2
          id="escuela-clases-cerradas-titulo"
          className={`mt-5 ${hubSectionTitle}`}
        >
          Clases todavía cerradas
        </h2>
        <p className={`mt-3 ${hubBody}`}>
          {message || 'Las clases de entrenamiento se abren cuando empieza tu formación.'}
        </p>
        <button type="button" onClick={onClose} className={`${hubPrimaryCta} mt-6`}>
          Entendido
        </button>
      </div>
    </div>
  );
}
