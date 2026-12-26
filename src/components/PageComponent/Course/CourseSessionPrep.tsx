'use client';

import { useState } from 'react';
import MoveCrewVideoPlayer from '../ClassPage/MoveCrewVideoPlayer';
import TrainingClip from './TrainingClip';

type Variant = { id: string; name: string; prescription: string; rest?: string; demoVideoId: string; previewVideoKey?: string };
type Exercise = { id: string; name: string; description?: string; context?: string; variants: Variant[] };

export default function CourseSessionPrep({
  slug,
  sessionTitle,
  exercises,
  initialChoices,
  onProgram,
  onReady,
}: {
  slug: string;
  sessionTitle: string;
  exercises: Exercise[];
  initialChoices?: Record<string, string>;
  onProgram?: () => void;
  onReady: (preferences: { exerciseId: string; variantId: string }[]) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<Record<string, string>>(initialChoices || {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const reviewing = step >= exercises.length;
  const exercise = exercises[Math.min(step, Math.max(exercises.length - 1, 0))];
  const selected = exercise?.variants.find((variant) => variant.id === choices[exercise.id]) || null;
  const total = exercises.length + 1;
  const progress = Math.round(((reviewing ? exercises.length : step) / total) * 100);

  async function confirm() {
    const preferences = exercises.map((item) => ({ exerciseId: item.id, variantId: choices[item.id] || '' }));
    if (preferences.some((row) => !row.variantId)) {
      setError('Falta elegir una variante.');
      setStep(exercises.findIndex((item) => !choices[item.id]));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onReady(preferences);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las variantes');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-0 top-[9.25rem] z-40 overflow-y-auto bg-palette-ink font-montserrat text-palette-cream">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-6 md:px-8">
        <p className="text-xs text-palette-cream/50">{sessionTitle}</p>
        <h1 className="mt-1 text-2xl font-semibold">Prepará tu entrenamiento</h1>
        <p className="mt-2 text-sm text-palette-cream/60">
          {reviewing ? 'Revisá las variantes antes de empezar.' : `Ejercicio ${step + 1} de ${exercises.length}`}
        </p>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-palette-cream" style={{ width: `${progress}%` }} />
        </div>

        {reviewing ? (
          <ul className="mt-8 space-y-3">
            {exercises.map((item, itemIndex) => {
              const chosen = item.variants.find((variant) => variant.id === choices[item.id]);
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => setStep(itemIndex)} className="w-full rounded-xl border border-white/10 px-4 py-3 text-left hover:bg-white/5">
                    <span className="block text-sm font-medium">{item.context ? `${item.context} · ` : ''}{item.name}</span>
                    <span className="mt-1 block text-sm text-palette-cream/60">{chosen?.name || 'Sin elegir'}{chosen?.prescription ? ` · ${chosen.prescription}` : ''}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : exercise ? (
          <div className="mt-8">
            {exercise.context ? <p className="text-xs text-palette-cream/50">{exercise.context}</p> : null}
            <h2 className="text-xl font-semibold">{exercise.name}</h2>
            {exercise.description ? <p className="mt-2 text-sm leading-relaxed text-palette-cream/65">{exercise.description}</p> : null}
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {exercise.variants.map((variant) => {
                const active = choices[exercise.id] === variant.id;
                return (
                  <div
                    key={variant.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setChoices((current) => ({ ...current, [exercise.id]: variant.id }))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setChoices((current) => ({ ...current, [exercise.id]: variant.id }));
                      }
                    }}
                    className={`rounded-xl border px-4 py-4 text-left ${active ? 'border-palette-cream bg-white/10' : 'border-white/10 hover:bg-white/5'}`}
                  >
                    {variant.previewVideoKey ? (
                      <span className="mb-3 block aspect-video overflow-hidden rounded-lg bg-black">
                        <TrainingClip slug={slug} videoKey={variant.previewVideoKey} mode="preview" />
                      </span>
                    ) : null}
                    <span className="block text-sm font-medium">{variant.name || 'Variante'}</span>
                    {variant.prescription ? <span className="mt-1 block text-xs text-palette-cream/60">{variant.prescription}</span> : null}
                    {variant.rest ? <span className="mt-1 block text-xs text-palette-cream/45">Descanso {variant.rest}</span> : null}
                  </div>
                );
              })}
            </div>
            {selected?.demoVideoId && !selected.previewVideoKey ? (
              <div className="mx-auto mt-5 aspect-video w-full max-w-xl overflow-hidden rounded-lg">
                <MoveCrewVideoPlayer key={selected.demoVideoId} videoId={selected.demoVideoId} userStartsPlayback className="!shadow-none !ring-0" />
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <button type="button" disabled={step === 0 || saving} onClick={() => setStep((current) => Math.max(0, current - 1))} className="rounded-full border border-white/15 px-4 py-2.5 text-sm disabled:opacity-30">
            Anterior
          </button>
          {reviewing ? (
            <button type="button" disabled={saving} onClick={confirm} className="rounded-full bg-palette-cream px-5 py-2.5 text-sm font-medium text-palette-ink disabled:opacity-40">
              Listo para entrenar
            </button>
          ) : (
            <button
              type="button"
              disabled={!exercise || !choices[exercise.id]}
              onClick={() => setStep((current) => current + 1)}
              className="rounded-full bg-palette-cream px-5 py-2.5 text-sm font-medium text-palette-ink disabled:opacity-40"
            >
              Siguiente
            </button>
          )}
          {onProgram ? <button type="button" onClick={onProgram} className="text-sm text-palette-cream/60 underline">Ver mi programa</button> : null}
        </div>
      </div>
    </div>
  );
}
