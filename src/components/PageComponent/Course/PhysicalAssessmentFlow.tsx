'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import { cursoContenidoPath } from '../../../lib/cursoPaths';
import AssessmentClip from './AssessmentClip';

type Option = { value: string; label: string };
type Test = {
  id: string;
  name: string;
  instruction: string;
  resultType: 'level' | 'reps' | 'variant_reps' | 'seconds_bilateral';
  max: number;
  options: Option[];
  demoVideoKey: string;
  previewVideoKey: string;
};
type Result = {
  testId: string;
  level: string;
  reps: number | null;
  variant: string;
  secondsRight: number | null;
  secondsLeft: number | null;
  couldNotDo: boolean;
  note: string;
};
type Attempt = {
  status: string;
  step: string;
  testIndex: number;
  context: { trainsNow: string; goal: string; discomfort: string };
  perception: Record<string, number | null>;
  results: Result[];
};
type Payload = {
  enabled: boolean;
  definition: { introVideoKey: string; tests: Test[]; week12AfterDays: number };
  week0: Attempt | null;
  week12: Attempt | null;
  schedule: { week12Open: boolean; week12OpensAt: string | null };
  comparison: { testId: string; name: string; before: string; after: string; change: string }[];
  perceptionComparison: { key: string; label: string; change: string }[];
};

const inputClass = 'w-full rounded-xl border border-palette-stone/40 bg-white px-3 py-3 text-base text-gray-900 placeholder:text-gray-500';
function answerText(test: Test, saved?: Result) {
  if (!saved) return 'Sin respuesta';
  if (saved.couldNotDo) return saved.note ? `No la pude hacer. ${saved.note}` : 'No la pude hacer';
  if (test.resultType === 'level') return test.options.find((option) => option.value === saved.level)?.label || 'Sin respuesta';
  if (test.resultType === 'reps') return saved.reps == null ? 'Sin respuesta' : `${saved.reps} repeticiones`;
  if (test.resultType === 'variant_reps') {
    const variant = test.options.find((option) => option.value === saved.variant)?.label || '';
    const reps = saved.reps == null ? '' : `${saved.reps} repeticiones`;
    return [variant, reps].filter(Boolean).join(' · ') || 'Sin respuesta';
  }
  if (saved.secondsRight == null || saved.secondsLeft == null) return 'Sin respuesta';
  return `${saved.secondsRight} s derecha · ${saved.secondsLeft} s izquierda`;
}

const emptyResult = (testId: string): Result => ({
  testId, level: '', reps: null, variant: '', secondsRight: null, secondsLeft: null, couldNotDo: false, note: '',
});

const PERCEPTION = [
  { key: 'awareness', label: 'Qué tan bien percibís lo que pasa en tu cuerpo cuando te movés?' },
  { key: 'mobility', label: 'Qué tan libre sentís tu movilidad en el día a día?' },
  { key: 'strength', label: 'Qué tan fuerte te sentís?' },
  { key: 'autonomy', label: 'Qué tan capaz te sentís de armarte tu propio entrenamiento?' },
];

export default function PhysicalAssessmentFlow({ slug }: { slug: string }) {
  const search = useSearchParams();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [fullVideo, setFullVideo] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [draft, setDraft] = useState<{ context: Attempt['context']; perception: Record<string, number | null>; results: Result[] }>({
    context: { trainsNow: '', goal: '', discomfort: '' },
    perception: {},
    results: [],
  });

  const closingRequested = search?.get('moment') === 'week_12'
    || (search?.get('ver') !== 'comparacion' && data?.week0?.status === 'completed' && data.schedule.week12Open && data.week12?.status !== 'completed');
  const moment = data?.week0?.status === 'completed' && closingRequested && data.schedule.week12Open ? 'week_12' : 'week_0';
  const attempt = moment === 'week_12' ? data?.week12 : data?.week0;
  const tests = data?.definition.tests || [];
  const steps = useMemo(() => {
    const list = ['intro'];
    if (moment === 'week_0') list.push('context');
    tests.forEach((_, index) => list.push(`test:${index}`));
    list.push('perception', 'review');
    return list;
  }, [moment, tests]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion`, { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir la evaluación');
        return json as Payload;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!attempt || attempt.status === 'completed') return;
    setDraft({
      context: attempt.context || { trainsNow: '', goal: '', discomfort: '' },
      perception: attempt.perception || {},
      results: tests.map((test) => attempt.results.find((result) => result.testId === test.id) || emptyResult(test.id)),
    });
    const saved = steps.indexOf(attempt.step === 'test' ? `test:${attempt.testIndex || 0}` : attempt.step);
    setCursor(saved >= 0 ? saved : 0);
  }, [attempt, tests, steps]);

  async function persist(action: 'save' | 'complete', nextCursor = cursor) {
    const step = steps[nextCursor] || 'intro';
    const testIndex = step.startsWith('test:') ? Number(step.split(':')[1]) : 0;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          moment,
          step: step.startsWith('test:') ? 'test' : step,
          testIndex,
          context: draft.context,
          perception: draft.perception,
          results: draft.results,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      if (action === 'complete') {
        const fresh = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion`, { credentials: 'include', cache: 'no-store' });
        setData(await fresh.json());
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
      return false;
    } finally {
      setSaving(false);
    }
  }

  function updateResult(testId: string, patch: Partial<Result>) {
    setDraft((current) => ({
      ...current,
      results: current.results.map((result) => (result.testId === testId ? { ...result, ...patch } : result)),
    }));
  }

  const step = steps[cursor] || 'intro';
  const test = step.startsWith('test:') ? tests[Number(step.split(':')[1])] : null;
  const result = test ? draft.results.find((item) => item.testId === test.id) || emptyResult(test.id) : null;
  const showingComparison = Boolean(data && (search?.get('ver') === 'comparacion' || (data.week0?.status === 'completed' && data.week12?.status === 'completed' && !closingRequested)));

  return (
    <MainSideBar where="membership" flowLayout>
      <div className="min-h-screen bg-palette-cream pb-28 pt-20 font-montserrat text-palette-ink">
        <div className="mx-auto w-full max-w-lg px-4">
          <Link href={cursoContenidoPath(slug)} className="text-sm text-palette-stone underline">Volver al programa</Link>
          {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
          {!data ? <p className="mt-6 text-sm">Cargando…</p> : null}
          {data && !data.enabled ? <p className="mt-6 text-sm">Esta evaluación todavía no está disponible.</p> : null}
          {data?.enabled && showingComparison ? (
            <section className="mt-6 space-y-4">
              <h1 className="text-2xl font-semibold">Tu comparación</h1>
              <p className="text-sm text-palette-stone">Los cambios se muestran sin un juicio. Si algo no subió, queda registrado igual.</p>
              {data.comparison.map((item) => (
                <article key={item.testId} className="rounded-2xl bg-white p-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-sm text-palette-stone">{item.before} → {item.after}</p>
                  <p className="mt-2 text-sm">{item.change}</p>
                </article>
              ))}
              {data.perceptionComparison.map((item) => (
                <article key={item.key} className="rounded-2xl bg-white p-4">
                  <p className="text-sm">{item.label}</p>
                  <p className="mt-2 text-sm">{item.change}</p>
                </article>
              ))}
            </section>
          ) : null}
          {data?.enabled && !showingComparison && data.week0?.status === 'completed' && !data.schedule.week12Open ? (
            <div className="mt-6 space-y-2">
              <p className="text-sm">Tu evaluación inicial quedó guardada.</p>
              <p className="text-sm text-palette-stone">
                La de cierre se habilita el {data.schedule.week12OpensAt ? new Date(data.schedule.week12OpensAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) : `a los ${data.definition.week12AfterDays} días`}.
              </p>
            </div>
          ) : null}
          {data?.enabled && !showingComparison && attempt?.status !== 'completed' && moment === 'week_12' && !data.schedule.week12Open ? (
            <p className="mt-6 text-sm">La evaluación de cierre se habilita a los {data.definition.week12AfterDays} días de tu inicio.</p>
          ) : null}
          {data?.enabled && !showingComparison && (moment === 'week_0' || data.schedule.week12Open) && attempt?.status !== 'completed' ? (
            <section className="mt-6 space-y-5">
              <p className="text-xs uppercase tracking-wide text-palette-stone">{moment === 'week_0' ? 'Semana 0' : 'Semana 12'} · {cursor + 1} de {steps.length}</p>
              {step === 'intro' ? (
                <div className="space-y-4">
                  <h1 className="text-2xl font-semibold">{moment === 'week_0' ? 'Tu evaluación inicial' : 'Tu evaluación de cierre'}</h1>
                  <p className="text-sm leading-relaxed">No es un examen ni un diagnóstico. Son seis pruebas simples, en casa, en unos 15 minutos. Si alguna genera dolor, la frenás y marcás que no la pudiste hacer.</p>
                  {data.definition.introVideoKey ? <AssessmentClip slug={slug} videoKey={data.definition.introVideoKey} mode="full" /> : null}
                  <ul className="space-y-1 text-sm">
                    <li>Una silla sin apoyabrazos</li>
                    <li>Una pared</li>
                    <li>Un cronómetro</li>
                  </ul>
                </div>
              ) : null}
              {step === 'context' ? (
                <div className="space-y-4">
                  <h1 className="text-2xl font-semibold">Antes de las pruebas</h1>
                  <label className="block text-sm">Hoy entrenás algo? Qué y cuántas veces por semana
                    <input className={`${inputClass} mt-2`} value={draft.context.trainsNow} onChange={(event) => setDraft((current) => ({ ...current, context: { ...current.context, trainsNow: event.target.value } }))} />
                  </label>
                  <label className="block text-sm">Qué te gustaría lograr con tu cuerpo en estas 12 semanas?
                    <textarea className={`${inputClass} mt-2`} rows={4} value={draft.context.goal} onChange={(event) => setDraft((current) => ({ ...current, context: { ...current.context, goal: event.target.value } }))} />
                  </label>
                  <label className="block text-sm">Tenés alguna molestia o lesión que tengamos que tener en cuenta?
                    <textarea className={`${inputClass} mt-2`} rows={3} placeholder="Opcional" value={draft.context.discomfort} onChange={(event) => setDraft((current) => ({ ...current, context: { ...current.context, discomfort: event.target.value } }))} />
                  </label>
                </div>
              ) : null}
              {test && result ? (
                <div className="space-y-4">
                  <h1 className="text-2xl font-semibold">{test.name}</h1>
                  <p className="text-sm text-palette-stone">Prueba {tests.indexOf(test) + 1} de {tests.length}</p>
                  {test.previewVideoKey ? <AssessmentClip slug={slug} videoKey={test.previewVideoKey} mode="preview" /> : null}
                  {test.demoVideoKey ? (
                    <button type="button" className="text-sm underline" onClick={() => setFullVideo((current) => !current)}>
                      {fullVideo ? 'Ocultar explicación' : 'Ver explicación completa'}
                    </button>
                  ) : null}
                  {fullVideo && test.demoVideoKey ? <AssessmentClip slug={slug} videoKey={test.demoVideoKey} mode="full" /> : null}
                  <p className="text-sm leading-relaxed">{test.instruction}</p>
                  {test.resultType === 'level' ? (
                    <div className="space-y-2">
                      {test.options.map((option) => (
                        <button key={option.value} type="button" disabled={result.couldNotDo} onClick={() => updateResult(test.id, { level: option.value })} className={`block w-full rounded-xl border px-3 py-3 text-left text-sm ${result.level === option.value ? 'border-palette-ink bg-palette-ink text-palette-cream' : 'border-palette-stone/30 bg-white text-gray-900'}`}>
                          {option.value}. {option.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {test.resultType === 'variant_reps' ? (
                    <div className="space-y-3">
                      <select className={inputClass} value={result.variant} disabled={result.couldNotDo} onChange={(event) => updateResult(test.id, { variant: event.target.value })}>
                        <option value="">Elegí la variante</option>
                        {test.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                      <input className={inputClass} inputMode="numeric" placeholder="Repeticiones" value={result.reps ?? ''} disabled={result.couldNotDo} onChange={(event) => updateResult(test.id, { reps: event.target.value === '' ? null : Number(event.target.value) })} />
                    </div>
                  ) : null}
                  {test.resultType === 'reps' ? (
                    <input className={inputClass} inputMode="numeric" placeholder="Repeticiones en 30 s" value={result.reps ?? ''} disabled={result.couldNotDo} onChange={(event) => updateResult(test.id, { reps: event.target.value === '' ? null : Number(event.target.value) })} />
                  ) : null}
                  {test.resultType === 'seconds_bilateral' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <input className={inputClass} inputMode="numeric" placeholder="Segundos derecha" value={result.secondsRight ?? ''} disabled={result.couldNotDo} onChange={(event) => updateResult(test.id, { secondsRight: event.target.value === '' ? null : Number(event.target.value) })} />
                      <input className={inputClass} inputMode="numeric" placeholder="Segundos izquierda" value={result.secondsLeft ?? ''} disabled={result.couldNotDo} onChange={(event) => updateResult(test.id, { secondsLeft: event.target.value === '' ? null : Number(event.target.value) })} />
                    </div>
                  ) : null}
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="bg-white text-gray-900" checked={result.couldNotDo} onChange={(event) => updateResult(test.id, { couldNotDo: event.target.checked })} />
                    No la pude hacer
                  </label>
                  {result.couldNotDo ? (
                    <textarea className={inputClass} rows={3} placeholder="Si querés, contá por qué" value={result.note} onChange={(event) => updateResult(test.id, { note: event.target.value })} />
                  ) : null}
                </div>
              ) : null}
              {step === 'perception' ? (
                <div className="space-y-4">
                  <h1 className="text-2xl font-semibold">Cómo te sentís</h1>
                  <p className="text-sm text-palette-stone">De 1 a 10.</p>
                  {PERCEPTION.map((question) => (
                    <label key={question.key} className="block text-sm">{question.label}
                      <input className={`${inputClass} mt-2`} inputMode="numeric" placeholder="1 a 10" value={draft.perception[question.key] ?? ''} onChange={(event) => setDraft((current) => ({ ...current, perception: { ...current.perception, [question.key]: event.target.value === '' ? null : Number(event.target.value) } }))} />
                    </label>
                  ))}
                </div>
              ) : null}
              {step === 'review' ? (
                <div className="space-y-3">
                  <h1 className="text-2xl font-semibold">Revisá y confirmá</h1>
                  <p className="text-sm text-palette-stone">Tocá una respuesta para cambiarla antes de confirmar.</p>
                  {moment === 'week_0' ? (
                    <button type="button" className="block w-full rounded-2xl bg-white p-4 text-left" onClick={() => setCursor(steps.indexOf('context'))}>
                      <span className="block font-semibold">Contexto</span>
                      <span className="mt-1 block text-sm text-palette-stone">{draft.context.trainsNow || 'Sin respuesta'}</span>
                      <span className="mt-1 block text-sm text-palette-stone">{draft.context.goal || 'Sin objetivo'}</span>
                      {draft.context.discomfort ? <span className="mt-1 block text-sm text-palette-stone">{draft.context.discomfort}</span> : null}
                    </button>
                  ) : null}
                  {tests.map((item, index) => {
                    const saved = draft.results.find((entry) => entry.testId === item.id);
                    return (
                      <button key={item.id} type="button" className="block w-full rounded-2xl bg-white p-4 text-left" onClick={() => setCursor(steps.indexOf(`test:${index}`))}>
                        <span className="block font-semibold">{item.name}</span>
                        <span className="mt-1 block text-sm text-palette-stone">{answerText(item, saved)}</span>
                      </button>
                    );
                  })}
                  <button type="button" className="block w-full rounded-2xl bg-white p-4 text-left" onClick={() => setCursor(steps.indexOf('perception'))}>
                    <span className="block font-semibold">Percepción</span>
                    {PERCEPTION.map((question) => (
                      <span key={question.key} className="mt-1 block text-sm text-palette-stone">{question.label} {draft.perception[question.key] ?? '—'}/10</span>
                    ))}
                  </button>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
        {data?.enabled && !showingComparison && attempt?.status !== 'completed' ? (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-palette-stone/20 bg-palette-cream/95 px-4 py-3">
            <div className="mx-auto flex max-w-lg gap-2">
              <button type="button" className="rounded-full border border-palette-ink px-4 py-3 text-sm" disabled={cursor === 0 || saving} onClick={() => { setFullVideo(false); setCursor((current) => Math.max(0, current - 1)); }}>Atrás</button>
              {step === 'review' ? (
                <button type="button" className="flex-1 rounded-full bg-palette-ink px-4 py-3 text-sm text-palette-cream" disabled={saving} onClick={() => persist('complete')}>Confirmar</button>
              ) : (
                <button type="button" className="flex-1 rounded-full bg-palette-ink px-4 py-3 text-sm text-palette-cream" disabled={saving} onClick={async () => {
                  const next = Math.min(steps.length - 1, cursor + 1);
                  const ok = await persist('save', next);
                  if (ok) {
                    setFullVideo(false);
                    setCursor(next);
                  }
                }}>{step === 'intro' ? 'Empezar' : 'Siguiente'}</button>
              )}
            </div>
          </div>
        ) : null}
        <Footer />
      </div>
    </MainSideBar>
  );
}
