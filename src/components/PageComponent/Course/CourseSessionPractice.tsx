'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import MoveCrewVideoPlayer from '../ClassPage/MoveCrewVideoPlayer';
import TrainingClip from './TrainingClip';
import { cursoContenidoPath, cursoCuerpoPath } from '../../../lib/cursoPaths';
import { isOptionalChallenge } from '../../../lib/training/sessionLog.mjs';
import { hubBodyMutedOnLight, hubBodyOnLight, hubMetaOnLight } from './courseHubTypography';

type Variant = { id: string; name: string; prescription: string; rest: string; demoVideoId: string; demoVideoKey?: string; previewVideoKey?: string };
type Exercise = { id: string; name: string; description?: string; variants: Variant[] };
type Row = {
  exerciseId: string;
  variantId: string;
  reps: string;
  seconds: string;
  effort: string;
  skipped: boolean;
  confirmed: boolean;
  suggested: boolean;
};

const inputClass = 'w-full rounded-lg border border-palette-stone/50 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500';
const darkInputClass = 'w-full rounded-lg border border-white/20 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500';

function buildRows(
  exercises: Exercise[],
  preferences: { exerciseId: string; variantId: string }[],
  history: { exercises: { exerciseId: string; variantId: string; reps: number | null; seconds: number | null; confirmed: boolean }[] }[]
): Row[] {
  return exercises.map((exercise) => {
    const remembered = preferences.find((item) => item.exerciseId === exercise.id)?.variantId || '';
    const last = history
      .flatMap((entry) => entry.exercises)
      .find((item) => item.exerciseId === exercise.id && item.confirmed);
    const variantId = exercise.variants.some((variant) => variant.id === remembered)
      ? remembered
      : exercise.variants[0]?.id || '';
    return {
      exerciseId: exercise.id,
      variantId,
      reps: last?.reps != null ? String(last.reps) : '',
      seconds: last?.seconds != null ? String(last.seconds) : '',
      effort: '',
      skipped: false,
      confirmed: false,
      suggested: last?.reps != null || last?.seconds != null,
    };
  });
}

function workSeconds(prescription: string) {
  const minutes = prescription.match(/(\d+)\s*min/i);
  if (minutes) return Number(minutes[1]) * 60;
  if (/\dx/i.test(prescription)) return null;
  const seconds = prescription.match(/(\d+)\s*s\b/i);
  return seconds ? Number(seconds[1]) : null;
}

function restSeconds(rest: string) {
  const match = rest.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function setCount(prescription: string) {
  const match = prescription.match(/^(\d+)\s*x\b/i);
  return match ? Number(match[1]) : null;
}

function formatClock(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function Clock({ seconds, label }: { seconds: number; label: string }) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    setLeft(seconds);
    setRunning(false);
  }, [seconds]);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => {
      setLeft((current) => (current <= 1 ? 0 : current - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-palette-cream/70">{label}</span>
      <span className="min-w-[4.5rem] font-semibold tabular-nums">{formatClock(left)}</span>
      <button type="button" onClick={() => setRunning((current) => !current)} className="rounded-full border border-white/20 px-3 py-2 text-sm">
        {running ? 'Pausar' : 'Iniciar'}
      </button>
    </div>
  );
}

export default function CourseSessionPractice({
  slug,
  blockId,
  sessionId,
  sessionTitle,
  mode,
  exercises,
  preferences,
  history,
  minutes,
  blockTitle,
  onProgram,
  onSelf,
  onPreference,
  onSaved,
  onExit,
}: {
  slug: string;
  blockId: string;
  sessionId: string;
  sessionTitle: string;
  mode: 'guiado' | 'libre';
  exercises: Exercise[];
  preferences: { exerciseId: string; variantId: string }[];
  history: { exercises: { exerciseId: string; variantId: string; reps: number | null; seconds: number | null; confirmed: boolean }[] }[];
  minutes?: number | null;
  blockTitle?: string;
  onProgram?: () => void;
  onSelf?: () => void;
  onPreference?: (exerciseId: string, variantId: string) => void;
  onSaved: () => void;
  onExit: () => void;
}) {
  const initial = useMemo(() => buildRows(exercises, preferences, history), [exercises, preferences, history]);
  const [rows, setRows] = useState<Row[]>(initial);
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [setCursor, setSetCursor] = useState<Record<string, number>>({});
  const [resting, setResting] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [note, setNote] = useState('');
  const [summary, setSummary] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  function update(exerciseId: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.exerciseId === exerciseId ? { ...row, ...patch } : row)));
  }

  async function remember(exerciseId: string, variantId: string) {
    update(exerciseId, { variantId });
    onPreference?.(exerciseId, variantId);
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'variante', exerciseId, variantId }),
      });
      if (!res.ok) setMessage('La variante quedó elegida acá, pero no se pudo guardar para la próxima.');
    } catch {
      setMessage('La variante quedó elegida acá, pero no se pudo guardar para la próxima.');
    }
  }

  async function save(status: 'completed' | 'partial' | 'not_done') {
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'registro',
          blockId,
          sessionId,
          status,
          note,
          exercises: rows.map((row) => ({
            exerciseId: row.exerciseId,
            variantId: row.variantId,
            reps: row.reps === '' ? null : Number(row.reps),
            seconds: row.seconds === '' ? null : Number(row.seconds),
            effort: row.effort === '' ? null : Number(row.effort),
            skipped: row.skipped,
            confirmed: row.confirmed,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      setMessage(json.countsAsCompletion ? 'Sesión completa. La próxima queda lista.' : 'Quedó guardada. No cuenta como sesión completa.');
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  }

  if (exercises.length === 0) {
    return <p className={hubBodyOnLight}>Esta sesión no tiene ejercicios en la revisión publicada.</p>;
  }

  const exercise = exercises[Math.min(index, exercises.length - 1)];
  const row = rows.find((item) => item.exerciseId === exercise.id) || initial[index];
  const variant = exercise.variants.find((item) => item.id === row.variantId) || exercise.variants[0] || null;
  const challenge = isOptionalChallenge(exercise);
  const timer = variant ? workSeconds(variant.prescription) : null;
  const rest = variant ? restSeconds(variant.rest || '') : null;

  const summaryPanel = (
    <div className="space-y-4">
      <p className={mode === 'guiado' ? 'text-sm text-palette-cream/80' : hubBodyOnLight}>
        Revisá lo que hiciste. Un número sugerido no se guarda hasta que lo confirmes.
      </p>
      {exercises.map((item) => {
        const current = rows.find((entry) => entry.exerciseId === item.id);
        if (!current) return null;
        const chosen = item.variants.find((entry) => entry.id === current.variantId);
        return (
          <div key={item.id} className={`space-y-2 border-t pt-3 ${mode === 'guiado' ? 'border-white/10' : 'border-palette-stone/20'}`}>
            <p className="text-sm">{item.name}</p>
            <p className="text-xs opacity-70">{chosen?.name || 'Sin variante'}{chosen?.prescription ? ` · ${chosen.prescription}` : ''}</p>
            {current.suggested ? <p className="text-xs opacity-70">Sugerido a partir del último registro confirmado.</p> : null}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="bg-white text-gray-900" checked={current.skipped} onChange={(event) => update(item.id, { skipped: event.target.checked, confirmed: false })} />
              Omitido
            </label>
            <div className="grid grid-cols-3 gap-2">
              <input className={mode === 'guiado' ? darkInputClass : inputClass} inputMode="numeric" placeholder="Reps" value={current.reps} onChange={(event) => update(item.id, { reps: event.target.value, confirmed: false })} />
              <input className={mode === 'guiado' ? darkInputClass : inputClass} inputMode="numeric" placeholder="Segundos" value={current.seconds} onChange={(event) => update(item.id, { seconds: event.target.value, confirmed: false })} />
              <input className={mode === 'guiado' ? darkInputClass : inputClass} inputMode="numeric" placeholder="Esfuerzo 1-10" value={current.effort} onChange={(event) => update(item.id, { effort: event.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="bg-white text-gray-900" checked={current.confirmed} disabled={current.skipped} onChange={(event) => update(item.id, { confirmed: event.target.checked })} />
              Confirmo lo que hice
            </label>
          </div>
        );
      })}
      <textarea className={mode === 'guiado' ? darkInputClass : inputClass} rows={2} placeholder="Nota opcional" value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={saving} onClick={() => save('completed')} className={mode === 'guiado' ? 'rounded-full bg-palette-cream px-4 py-2 text-sm text-palette-ink' : 'rounded-full bg-palette-ink px-4 py-2 text-sm text-palette-cream'}>Guardar completa</button>
        <button type="button" disabled={saving} onClick={() => save('partial')} className="rounded-full border border-current px-4 py-2 text-sm">Guardar parcial</button>
        <button type="button" disabled={saving} onClick={() => save('not_done')} className="rounded-full border border-current px-4 py-2 text-sm">No la hice</button>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
    </div>
  );

  if (mode === 'libre') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-palette-ink">{sessionTitle}</h2>
          <button type="button" onClick={onExit} className="text-sm text-palette-ink underline">Volver</button>
        </div>
        <ol className="space-y-2">
          {exercises.map((item) => {
            const current = rows.find((entry) => entry.exerciseId === item.id);
            const chosen = item.variants.find((entry) => entry.id === current?.variantId) || item.variants[0];
            return (
              <li key={item.id} className="rounded-xl bg-white p-4">
                <p className="font-medium text-palette-ink">{item.name}</p>
                {item.description ? <p className={`${hubBodyMutedOnLight} mt-1`}>{item.description}</p> : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.variants.map((option) => (
                    <button key={option.id} type="button" onClick={() => remember(item.id, option.id)} className={`rounded-full border px-3 py-1 text-xs ${option.id === current?.variantId ? 'border-palette-ink bg-palette-ink text-palette-cream' : 'border-palette-stone/40 bg-white text-palette-ink'}`}>
                      {option.name || 'Variante'}
                    </button>
                  ))}
                </div>
                {chosen?.prescription ? <p className={`${hubMetaOnLight} mt-2`}>{chosen.prescription}{chosen.rest ? ` · descanso ${chosen.rest}` : ''}</p> : null}
              </li>
            );
          })}
        </ol>
        <button type="button" onClick={() => setSummary(true)} className="rounded-full bg-palette-ink px-5 py-2 text-sm text-palette-cream">Revisar y registrar</button>
        {summary ? <div className="rounded-2xl border border-palette-stone/30 bg-white p-4 text-palette-ink">{summaryPanel}</div> : null}
      </div>
    );
  }

  const noted = rows.filter((item) => item.confirmed || item.skipped).length;
  const sets = variant ? setCount(variant.prescription) : null;
  const currentSet = Math.min(setCursor[exercise.id] || 0, sets ? sets - 1 : 0);
  const videoId = variant?.demoVideoId || '';
  const progress = exercises.length > 0 ? Math.round((noted / exercises.length) * 100) : 0;

  function finishExercise() {
    update(exercise.id, {
      confirmed: true,
      skipped: false,
      ...(row.suggested ? { reps: '', seconds: '', suggested: false } : {}),
    });
    setResting(false);
  }

  function completeStep() {
    if (sets && currentSet < sets - 1) {
      setSetCursor((current) => ({ ...current, [exercise.id]: currentSet + 1 }));
      setResting(Boolean(rest));
      return;
    }
    finishExercise();
  }

  function goTo(nextIndex: number) {
    setIndex(nextIndex);
    setResting(false);
    setListOpen(false);
  }

  const exerciseList = (
    <ol className="space-y-1">
      {exercises.map((item, itemIndex) => {
        const current = rows.find((entry) => entry.exerciseId === item.id);
        const chosen = item.variants.find((entry) => entry.id === current?.variantId) || item.variants[0];
        const done = Boolean(current?.confirmed || current?.skipped);
        const active = itemIndex === index;
        return (
          <li key={item.id}>
            <button type="button" onClick={() => goTo(itemIndex)} className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left ${active ? 'bg-white/10' : 'hover:bg-white/5'}`}>
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${done ? 'border-palette-sage bg-palette-sage text-palette-ink' : active ? 'border-palette-cream text-palette-cream' : 'border-white/25 text-transparent'}`}>
                {done ? '✓' : '·'}
              </span>
              <span className="min-w-0">
                <span className={`block truncate text-sm ${active ? 'text-palette-cream' : 'text-palette-cream/75'}`}>{item.name}</span>
                <span className="block truncate text-xs text-palette-cream/45">{chosen?.name || 'Sin variante'}{chosen?.prescription ? ` · ${chosen.prescription}` : ''}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );

  const panelFooter = (
    <div className="flex flex-col items-start gap-2 text-sm text-palette-cream/60">
      {onProgram ? <button type="button" onClick={onProgram} className="underline">Ver mi programa</button> : null}
      {onSelf ? <button type="button" onClick={onSelf} className="underline">Entrenar por mi cuenta</button> : null}
      <Link href={cursoCuerpoPath(slug)} className="underline">
        {slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi cuerpo'}
      </Link>
      <Link href={cursoContenidoPath(slug)} className="underline">{slug === 'cuerpo-autonomo' ? 'Formación' : 'Aprender'}</Link>
    </div>
  );

  return (
    <div className="fixed inset-x-0 bottom-0 top-[9.25rem] z-40 flex bg-palette-ink font-montserrat text-palette-cream">
      <aside className="hidden h-full w-[280px] shrink-0 flex-col border-r border-white/10 md:flex lg:w-[320px]">
        <div className="shrink-0 border-b border-white/10 px-5 py-4">
          {blockTitle ? <p className="text-xs text-palette-cream/45">{blockTitle}</p> : null}
          <h2 className="mt-1 text-base font-semibold leading-snug">{sessionTitle}</h2>
          <p className="mt-2 text-xs text-palette-cream/55">{minutes ? `${minutes} min · ` : ''}{noted}/{exercises.length} ejercicios</p>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-palette-cream" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">{exerciseList}</div>
        <div className="shrink-0 border-t border-white/10 px-5 py-4">{panelFooter}</div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col px-4 py-4 md:px-8 md:py-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-palette-cream/50">Ejercicio {index + 1} de {exercises.length}</p>
              <h1 className="mt-1 text-2xl font-semibold leading-tight">{exercise.name}</h1>
              {exercise.description ? <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-palette-cream/65">{exercise.description}</p> : null}
            </div>
            <button type="button" onClick={() => setListOpen(true)} className="shrink-0 rounded-full border border-white/15 px-3 py-2 text-sm md:hidden">
              Ejercicios
            </button>
          </div>
          <div className="mx-auto aspect-video w-full overflow-hidden rounded-lg bg-white/[0.04] md:w-[min(100%,56rem,calc((100dvh-18rem)*16/9))]">
            {variant?.demoVideoKey ? (
              <TrainingClip key={variant.demoVideoKey} slug={slug} videoKey={variant.demoVideoKey} mode="full" />
            ) : videoId ? (
              <MoveCrewVideoPlayer key={videoId} videoId={videoId} userStartsPlayback className="!aspect-auto h-full w-full !shadow-none !ring-0" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                <p className="text-sm text-palette-cream/80">Esta variante no tiene video</p>
                <p className="max-w-xs text-xs text-palette-cream/50">La prescripción está debajo. Podés entrenar igual.</p>
              </div>
            )}
          </div>
          <div className="mx-auto mt-4 w-full space-y-4 md:w-[min(100%,56rem,calc((100dvh-18rem)*16/9))]">
            <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs text-palette-cream/45">Variante</p>
                {exercise.variants.length > 1 ? (
                  <select
                    className="mt-1 w-full max-w-xs rounded-lg border border-white/15 bg-white px-3 py-2 text-sm text-gray-900"
                    value={variant?.id || ''}
                    onChange={(event) => remember(exercise.id, event.target.value)}
                  >
                    {exercise.variants.map((option) => (
                      <option key={option.id} value={option.id}>{option.name || 'Variante'}</option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-1 text-sm">{variant?.name || 'Sin variante'}</p>
                )}
              </div>
              <p className="text-sm text-palette-cream/70">
                {variant?.prescription || 'Sin prescripción'}
                {variant?.rest ? ` · descanso ${variant.rest}` : ''}
              </p>
            </div>
            {challenge ? <p className="text-sm text-palette-cream/55">Desafío opcional. Omitirlo no frena la sesión.</p> : null}
            {started && resting && rest ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Clock key={`${exercise.id}-rest-${currentSet}`} seconds={rest} label="Descanso" />
                <button type="button" onClick={() => setResting(false)} className="rounded-full bg-palette-cream px-5 py-2.5 text-sm font-medium text-palette-ink">Continuar</button>
              </div>
            ) : null}
            {started && !resting && !sets && timer ? <Clock key={`${exercise.id}-work`} seconds={timer} label={challenge ? 'Desafío' : 'Tiempo'} /> : null}
            {started && sets ? <p className="text-sm text-palette-cream/70">Serie {currentSet + 1} de {sets}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
              {started && !resting ? (
                <button type="button" onClick={completeStep} disabled={row.confirmed} className="rounded-full bg-palette-cream px-5 py-2.5 text-sm font-medium text-palette-ink disabled:opacity-40">
                  {row.confirmed ? 'Ejercicio listo' : sets && currentSet < sets - 1 ? 'Completar serie' : 'Completar ejercicio'}
                </button>
              ) : started ? null : (
                <button type="button" onClick={() => { setIndex(0); setStarted(true); setResting(false); }} className="rounded-full bg-palette-cream px-5 py-2.5 text-sm font-medium text-palette-ink">
                  Comenzar entrenamiento
                </button>
              )}
              <button type="button" onClick={() => goTo(Math.max(0, index - 1))} className="rounded-full border border-white/15 px-4 py-2.5 text-sm">Anterior</button>
              <button type="button" onClick={() => goTo(Math.min(exercises.length - 1, index + 1))} className="rounded-full border border-white/15 px-4 py-2.5 text-sm">Siguiente</button>
              {started && challenge ? (
                <button type="button" onClick={() => { update(exercise.id, { skipped: true, confirmed: false }); goTo(Math.min(exercises.length - 1, index + 1)); }} className="rounded-full border border-white/15 px-4 py-2.5 text-sm">
                  Omitir desafío
                </button>
              ) : null}
              {started ? (
                <button type="button" onClick={() => setSummary(true)} className="rounded-full border border-white/15 px-4 py-2.5 text-sm">Revisar sesión</button>
              ) : null}
            </div>
            {message ? <p className="text-sm">{message}</p> : null}
          </div>
        </div>
      </div>
      {listOpen ? (
        <div className="absolute inset-0 z-20 flex flex-col bg-palette-ink md:hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <p className="text-sm font-medium">{sessionTitle}</p>
            <button type="button" onClick={() => setListOpen(false)} className="text-sm underline">Cerrar</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">{exerciseList}</div>
          <div className="border-t border-white/10 px-4 py-4">{panelFooter}</div>
        </div>
      ) : null}
      {summary ? (
        <div className="absolute inset-0 z-30 overflow-y-auto bg-palette-ink p-5 md:p-8">
          <button type="button" onClick={() => setSummary(false)} className="mb-4 text-sm underline">Volver al ejercicio</button>
          <div className="mx-auto max-w-2xl">{summaryPanel}</div>
        </div>
      ) : null}
    </div>
  );
}
