'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import { cursoContenidoPath, cursoProgresoPath } from '../../../lib/cursoPaths';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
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
type Question = {
  id: string;
  group: 'context' | 'perception' | 'reflection';
  prompt: string;
  inputType: 'short' | 'long' | 'scale';
  required: boolean;
  moments: string[];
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
  moment: string;
  sequence: number;
  status: string;
  step: string;
  testIndex: number;
  answers?: { questionId: string; value: string }[];
  context?: { trainsNow?: string; goal?: string; discomfort?: string };
  perception?: Record<string, number | null>;
  reflection?: string;
  results: Result[];
};
type Payload = {
  enabled: boolean;
  definition: { introVideoKey: string; tests: Test[]; questions: Question[]; week12AfterDays: number };
  current: { moment: string; sequence: number; label: string; opensAt: string | null } | null;
  attempt: Attempt | null;
  schedule: { week12Open: boolean; week12OpensAt: string | null };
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

function hydrateAnswers(attempt: Attempt | null): Record<string, string> {
  const answers: Record<string, string> = {};
  (attempt?.answers || []).forEach((answer) => {
    answers[answer.questionId] = answer.value;
  });
  if (!answers.trains && attempt?.context?.trainsNow) answers.trains = attempt.context.trainsNow;
  if (!answers.goal && attempt?.context?.goal) answers.goal = attempt.context.goal;
  if (!answers.discomfort && attempt?.context?.discomfort) answers.discomfort = attempt.context.discomfort;
  if (!answers.reflection && attempt?.reflection) answers.reflection = attempt.reflection;
  (['awareness', 'mobility', 'strength', 'autonomy'] as const).forEach((key) => {
    if (!answers[key] && attempt?.perception?.[key] != null) answers[key] = String(attempt.perception[key]);
  });
  return answers;
}

export default function PhysicalAssessmentFlow({ slug }: { slug: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [fullVideo, setFullVideo] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Result[]>([]);

  const moment = data?.current?.moment || 'week_0';
  const questions = useMemo(
    () => (data?.definition.questions || []).filter((question) => question.moments.includes(moment)),
    [data?.definition.questions, moment]
  );
  const tests = data?.definition.tests || [];
  const steps = useMemo(() => {
    const list = ['intro'];
    if (questions.some((question) => question.group === 'context')) list.push('context');
    tests.forEach((_, index) => list.push(`test:${index}`));
    if (questions.some((question) => question.group === 'reflection')) list.push('reflection');
    if (questions.some((question) => question.group === 'perception')) list.push('perception');
    list.push('review');
    return list;
  }, [questions, tests]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion`, { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (res.status === 401 && typeof window !== 'undefined') {
          saveRedirectUrl(window.location.pathname + window.location.search);
          router.push('/iniciar-sesion');
        }
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir la evaluación');
        return json as Payload;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, router]);

  useEffect(() => {
    const attempt = data?.attempt;
    if (!attempt || attempt.status === 'completed') return;
    setAnswers(hydrateAnswers(attempt));
    setResults(tests.map((test) => attempt.results.find((result) => result.testId === test.id) || emptyResult(test.id)));
    const saved = steps.indexOf(attempt.step === 'test' ? `test:${attempt.testIndex || 0}` : attempt.step);
    setCursor(saved >= 0 ? saved : 0);
  }, [data?.attempt, steps]);

  async function persist(action: 'save' | 'complete', nextCursor = cursor) {
    if (!data?.current) return false;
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
          moment: data.current.moment,
          sequence: data.current.sequence,
          step: step.startsWith('test:') ? 'test' : step,
          testIndex,
          answers,
          results,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      if (action === 'complete') router.push(cursoProgresoPath(slug));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
      return false;
    } finally {
      setSaving(false);
    }
  }

  function updateResult(testId: string, patch: Partial<Result>) {
    setResults((current) => current.map((result) => (result.testId === testId ? { ...result, ...patch } : result)));
  }

  const step = steps[cursor] || 'intro';
  const test = step.startsWith('test:') ? tests[Number(step.split(':')[1])] : null;
  const result = test ? results.find((item) => item.testId === test.id) || emptyResult(test.id) : null;
  const requested = search?.get('moment');
  const requestedSequence = search?.get('sequence');
  const requestedMatches = !requested || Boolean(data?.current && data.current.moment === requested && (requested !== 'follow_up' || String(data.current.sequence) === (requestedSequence || '1')));
  const groupQuestions = (group: Question['group']) => questions.filter((question) => question.group === group);

  return (
    <MainSideBar where="membership" flowLayout>
      <div className="min-h-screen bg-palette-cream pb-28 pt-20 font-montserrat text-palette-ink">
        <div className="mx-auto w-full max-w-lg px-4">
          <div className="flex gap-4 text-sm">
            <Link href={cursoContenidoPath(slug)} className="text-palette-stone underline">Programa</Link>
            <Link href={cursoProgresoPath(slug)} className="text-palette-stone underline">Mi progreso</Link>
          </div>
          {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
          {!data ? <p className="mt-6 text-sm">Cargando…</p> : null}
          {data && !data.enabled ? <p className="mt-6 text-sm">Esta evaluación todavía no está disponible.</p> : null}
          {data?.enabled && (!data.current || !requestedMatches) ? (
            <div className="mt-6 space-y-2">
              <p className="text-sm">Ahora no hay una evaluación abierta para completar.</p>
              <p className="text-sm text-palette-stone">
                {data.schedule.week12OpensAt && !data.schedule.week12Open
                  ? `La siguiente se habilita el ${new Date(data.schedule.week12OpensAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}.`
                  : 'Cuando se habilite, la vas a ver en Mi progreso.'}
              </p>
            </div>
          ) : null}
          {data?.enabled && data.current && requestedMatches ? (
            <section className="mt-6 space-y-5">
              <p className="text-xs uppercase tracking-wide text-palette-stone">{data.current.label} · {cursor + 1} de {steps.length}</p>
              {step === 'intro' ? (
                <div className="space-y-4">
                  <h1 className="text-2xl font-semibold">{data.current.label}</h1>
                  <p className="text-sm leading-relaxed">No es un examen ni un diagnóstico. Son seis pruebas simples, en casa, en unos 15 minutos. Si alguna genera dolor, la frenás y marcás que no la pudiste hacer.</p>
                  {data.definition.introVideoKey ? <AssessmentClip slug={slug} videoKey={data.definition.introVideoKey} mode="full" /> : null}
                  <ul className="space-y-1 text-sm">
                    <li>Una silla sin apoyabrazos</li>
                    <li>Una pared</li>
                    <li>Un cronómetro</li>
                  </ul>
                </div>
              ) : null}
              {step === 'context' || step === 'reflection' || step === 'perception' ? (
                <div className="space-y-4">
                  <h1 className="text-2xl font-semibold">{step === 'perception' ? 'Cómo te sentís' : step === 'reflection' ? 'Desde la última vez' : 'Antes de las pruebas'}</h1>
                  {step === 'perception' ? <p className="text-sm text-palette-stone">De 1 a 10.</p> : null}
                  {groupQuestions(step === 'context' ? 'context' : step === 'reflection' ? 'reflection' : 'perception').map((question) => (
                    <label key={question.id} className="block text-sm">{question.prompt}
                      {question.inputType === 'short' || question.inputType === 'scale' ? (
                        <input className={`${inputClass} mt-2`} inputMode={question.inputType === 'scale' ? 'numeric' : 'text'} placeholder={question.inputType === 'scale' ? '1 a 10' : question.required ? '' : 'Opcional'} value={answers[question.id] || ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} />
                      ) : (
                        <textarea className={`${inputClass} mt-2`} rows={4} placeholder={question.required ? '' : 'Opcional'} value={answers[question.id] || ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} />
                      )}
                    </label>
                  ))}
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
              {step === 'review' ? (
                <div className="space-y-3">
                  <h1 className="text-2xl font-semibold">Revisá y confirmá</h1>
                  <p className="text-sm text-palette-stone">Tocá una respuesta para cambiarla antes de confirmar.</p>
                  {(['context', 'reflection', 'perception'] as const).map((group) => {
                    const items = groupQuestions(group);
                    if (!items.length) return null;
                    return (
                      <button key={group} type="button" className="block w-full rounded-2xl bg-white p-4 text-left" onClick={() => setCursor(steps.indexOf(group))}>
                        {items.map((question) => (
                          <span key={question.id} className="mt-1 block text-sm text-gray-900">{question.prompt}: {answers[question.id] || 'Sin respuesta'}{question.inputType === 'scale' && answers[question.id] ? '/10' : ''}</span>
                        ))}
                      </button>
                    );
                  })}
                  {tests.map((item, index) => {
                    const saved = results.find((entry) => entry.testId === item.id);
                    return (
                      <button key={item.id} type="button" className="block w-full rounded-2xl bg-white p-4 text-left" onClick={() => setCursor(steps.indexOf(`test:${index}`))}>
                        <span className="block font-semibold">{item.name}</span>
                        <span className="mt-1 block text-sm text-gray-800">{answerText(item, saved)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
        {data?.enabled && data.current && requestedMatches ? (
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
