'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import ModuleLibrarySkeleton from '../../ModuleLibrarySkeleton';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import { cursoContenidoPath, cursoEntrenamientoPath } from '../../../lib/cursoPaths';
import CourseSessionPrep from './CourseSessionPrep';
import CourseTrainingNav from './CourseTrainingNav';
import { hubBodyOnLight, hubMetaOnLight, hubSectionTitleOnLight } from './courseHubTypography';

type Test = {
  id: string;
  name: string;
  objective: string;
  instructions: string;
  videoId: string;
  resultType: string;
  unit: string;
  laterality: string;
  required: boolean;
};
type Variant = { id: string; name: string; prescription: string; rest?: string; demoVideoId: string; previewVideoKey?: string };
type Exercise = { id: string; name: string; description?: string; variants: Variant[] };
type Attempt = { id: string; testId: string; status: string; notes: string };
type Session = { blockId: string; sessionId: string; code: string; title: string; exercises: Exercise[] };
type Payload = {
  visible: boolean;
  required: boolean;
  ready: boolean;
  step: string | null;
  entrenamientoPath?: string;
  tests: Test[];
  session: Session | null;
  sessions?: Session[];
  attempts: Attempt[];
  preferences: { exerciseId: string; variantId: string }[];
  nombre?: string;
};

function openingSessions(data: Payload | null) {
  if (!data) return [];
  if (Array.isArray(data.sessions) && data.sessions.length) return data.sessions;
  return data.session ? [data.session] : [];
}

const inputClass = 'w-full rounded-lg border border-palette-stone/50 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500';

function GuideVideo({ videoId }: { videoId: string }) {
  const [token, setToken] = useState('');
  useEffect(() => {
    let cancelled = false;
    fetch('/api/vimeo/getPrivateToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.privateToken) setToken(data.privateToken);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [videoId]);
  if (!videoId) return null;
  const src = `https://player.vimeo.com/video/${encodeURIComponent(videoId)}?title=0&byline=0&portrait=0${token ? `&h=${encodeURIComponent(token)}` : ''}`;
  return (
    <div className="relative mt-3 aspect-video overflow-hidden rounded-lg bg-palette-ink">
      <iframe src={src} className="absolute inset-0 h-full w-full" allow="fullscreen; picture-in-picture" title="Video guía" />
    </div>
  );
}

export default function CourseTrainingOnboarding({ slug }: { slug: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { value: string; left: string; right: string; notes: string; skipped: boolean }>>({});
  const [choices, setChoices] = useState<Record<string, string>>({});

  async function load() {
    const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento/onboarding`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir el recorrido');
    setData(json);
    const nextChoices: Record<string, string> = {};
    const sessions = Array.isArray(json.sessions) && json.sessions.length ? json.sessions : json.session ? [json.session] : [];
    for (const session of sessions) {
      for (const exercise of session.exercises || []) {
        const remembered = (json.preferences || []).find((item: { exerciseId: string }) => item.exerciseId === exercise.id)?.variantId;
        if (exercise.variants.length === 1) nextChoices[exercise.id] = exercise.variants[0].id;
        else if (exercise.variants.some((variant: Variant) => variant.id === remembered)) nextChoices[exercise.id] = remembered;
      }
    }
    setChoices(nextChoices);
  }

  useEffect(() => {
    let cancelled = false;
    load()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function post(body: object) {
    const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento/onboarding`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
    return json;
  }

  async function saveTest(test: Test) {
    const draft = drafts[test.id] || { value: '', left: '', right: '', notes: '', skipped: false };
    const values = draft.skipped
      ? []
      : test.laterality === 'bilateral'
        ? [
            { side: 'left', numericValue: draft.left, textValue: draft.left },
            { side: 'right', numericValue: draft.right, textValue: draft.right },
          ]
        : [{ side: 'none', numericValue: draft.value, textValue: draft.value }];
    try {
      await post({
        kind: 'evaluacion',
        testId: test.id,
        status: draft.skipped ? 'not_performed' : 'completed',
        notes: draft.notes,
        values,
      });
      setNotice(`${test.name} quedó guardada.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
    }
  }

  async function continueEvaluations() {
    try {
      await post({ kind: 'continuar' });
      setNotice('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo continuar');
    }
  }

  async function saveVariants(preferences: { exerciseId: string; variantId: string }[]) {
    const merged = { ...choices };
    for (const row of preferences) {
      if (row.variantId) merged[row.exerciseId] = row.variantId;
    }
    const pending = openingSessions(data).flatMap((session) => session.exercises).filter((exercise) => exercise.variants.length > 1 && !merged[exercise.id]);
    if (pending.length > 0) {
      throw new Error(`Elegí una variante para: ${pending.map((exercise) => exercise.name).join(', ')}`);
    }
    const json = await post({
      kind: 'variantes',
      preferences: Object.entries(merged).map(([exerciseId, variantId]) => ({ exerciseId, variantId })),
    });
    if (json.step === 'completo') {
      window.location.assign(json.entrenamientoPath || cursoEntrenamientoPath(slug));
      return;
    }
    await load();
  }

  async function finish() {
    try {
      const json = await post({ kind: 'continuar' });
      window.location.assign(json.entrenamientoPath || cursoEntrenamientoPath(slug));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cerrar el recorrido');
    }
  }

  if (!data && !error) {
    return <ModuleLibrarySkeleton />;
  }

  const step = data?.step;
  const answered = new Set((data?.attempts || []).filter((item) => item.status === 'completed' || item.status === 'not_performed').map((item) => item.testId));
  const choiceExercises = openingSessions(data).flatMap((session) => session.exercises
    .filter((exercise) => exercise.variants.length > 1)
    .map((exercise) => ({ ...exercise, context: session.title || session.code })));

  return (
    <MainSideBar where="membership" flowLayout>
      <div className="min-h-screen bg-palette-cream pt-16 font-montserrat text-palette-ink">
        {slug !== CUERPO_AUTONOMO_COURSE_SLUG ? (
          <CourseTrainingNav slug={slug} nombre={data?.nombre || 'Curso'} current="entrenamiento" preview={false} />
        ) : null}
        <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
          <h1 className={hubSectionTitleOnLight}>Antes de entrenar</h1>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          {notice ? <p className={hubBodyOnLight}>{notice}</p> : null}
          {data && !data.visible ? (
            <p className={hubBodyOnLight}>
              Este recorrido se abre cuando el entrenamiento está publicado. Mientras tanto podés seguir en las clases.
            </p>
          ) : null}
          {data?.visible && !data.required ? (
            <div className="space-y-3">
              <p className={hubBodyOnLight}>
                {data.ready
                  ? 'Tu recorrido inicial ya está cerrado. Podés cambiar las variantes cuando entrenes.'
                  : 'El recorrido inicial todavía no está activo: falta una revisión publicada y completa. Las clases siguen disponibles.'}
              </p>
              <Link href={data.entrenamientoPath || cursoEntrenamientoPath(slug)} className="inline-flex text-sm text-palette-ink underline">
                Ir a Mi entrenamiento
              </Link>
            </div>
          ) : null}
          {data?.required && step === 'evaluaciones' ? (
            <div className="space-y-4">
              <p className={hubBodyOnLight}>Las evaluaciones marcadas como obligatorias hay que responderlas. Si no pudiste hacer una, indicalo: queda registrada, sin un resultado inventado.</p>
              {data.tests.map((test) => {
                const draft = drafts[test.id] || { value: '', left: '', right: '', notes: '', skipped: false };
                return (
                  <article key={test.id} className="space-y-3 rounded-xl bg-white p-4">
                    <p className="font-semibold">{test.name}</p>
                    <p className={hubMetaOnLight}>{test.required ? 'Obligatoria' : 'Opcional'}{answered.has(test.id) ? ' · Guardada' : ''}</p>
                    {test.objective ? <p className={hubBodyOnLight}>{test.objective}</p> : null}
                    {test.instructions ? <p className={hubBodyOnLight}>{test.instructions}</p> : null}
                    {test.videoId ? <GuideVideo videoId={test.videoId} /> : <p className={hubMetaOnLight}>Esta evaluación no tiene video guía.</p>}
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="bg-white text-gray-900" checked={draft.skipped} onChange={(event) => setDrafts((current) => ({ ...current, [test.id]: { ...draft, skipped: event.target.checked } }))} />
                      No pude realizarla
                    </label>
                    {test.laterality === 'bilateral' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <input className={inputClass} placeholder={`Izquierdo${test.unit ? ` (${test.unit})` : ''}`} value={draft.left} onChange={(event) => setDrafts((current) => ({ ...current, [test.id]: { ...draft, left: event.target.value } }))} />
                        <input className={inputClass} placeholder={`Derecho${test.unit ? ` (${test.unit})` : ''}`} value={draft.right} onChange={(event) => setDrafts((current) => ({ ...current, [test.id]: { ...draft, right: event.target.value } }))} />
                      </div>
                    ) : (
                      <input className={inputClass} placeholder={test.unit ? `Resultado (${test.unit})` : 'Resultado'} value={draft.value} onChange={(event) => setDrafts((current) => ({ ...current, [test.id]: { ...draft, value: event.target.value } }))} />
                    )}
                    <textarea className={inputClass} rows={2} placeholder="Observaciones" value={draft.notes} onChange={(event) => setDrafts((current) => ({ ...current, [test.id]: { ...draft, notes: event.target.value } }))} />
                    <button type="button" onClick={() => saveTest(test)} className="rounded-full bg-palette-ink px-4 py-2 text-sm text-palette-cream">Guardar evaluación</button>
                  </article>
                );
              })}
              <button type="button" onClick={continueEvaluations} className="rounded-full bg-white px-4 py-2 text-sm text-palette-ink">Continuar a las variantes</button>
            </div>
          ) : null}
          {data?.required && step === 'variantes' && choiceExercises.length > 0 ? (
            <CourseSessionPrep
              slug={slug}
              sessionTitle="A1, B1 y C1"
              exercises={choiceExercises}
              initialChoices={choices}
              onReady={saveVariants}
            />
          ) : null}
          {data?.required && step === 'variantes' && choiceExercises.length === 0 ? (
            <div className="space-y-4">
              <p className={hubBodyOnLight}>Las primeras sesiones tienen una sola variante por ejercicio. Esa queda guardada.</p>
              <button type="button" onClick={() => saveVariants([]).catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron guardar las variantes'))} className="rounded-full bg-palette-ink px-4 py-2 text-sm text-palette-cream">Guardar y empezar A1</button>
            </div>
          ) : null}
          {data?.required && step === 'confirmacion' ? (
            <div className="space-y-4">
              <p className={hubBodyOnLight}>Las evaluaciones y las variantes de A1, B1 y C1 quedaron guardadas. A1 abre con lo que elegiste, y podés cambiarlo cuando entrenes.</p>
              <button type="button" onClick={finish} className="rounded-full bg-palette-ink px-4 py-2 text-sm text-palette-cream">Empezar A1</button>
            </div>
          ) : null}
          <Link href={cursoContenidoPath(slug)} className="inline-flex text-sm text-palette-ink underline">Ir a las clases</Link>
        </div>
        <Footer />
      </div>
    </MainSideBar>
  );
}
