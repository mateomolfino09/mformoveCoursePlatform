'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import ModuleLibrarySkeleton from '../../ModuleLibrarySkeleton';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import { cursoContenidoPath, cursoOnboardingPath } from '../../../lib/cursoPaths';
import {
  hubBlockTitleOnLight,
  hubBodyMutedOnLight,
  hubBodyOnLight,
  hubMetaOnLight,
  hubSectionTitleOnLight,
} from './courseHubTypography';
import CourseTrainingNav from './CourseTrainingNav';
import CourseSessionPractice from './CourseSessionPractice';
import CourseSessionPrep from './CourseSessionPrep';
import { sessionVariantPreparation } from '../../../lib/training/trainingOnboarding.mjs';

type Variant = { id: string; name: string; prescription: string; rest?: string; demoVideoId: string; demoVideoKey?: string; previewVideoKey?: string };
type Exercise = { id: string; name: string; description?: string; variants: Variant[] };
type Session = {
  id: string;
  code: string;
  title: string;
  videoId: string;
  exercises: Exercise[];
};
type Block = {
  id: string;
  title: string;
  durationHint: string;
  sessions: Session[];
};
type Assessment = { id: string; name: string; timing: string; blockTitle: string };
type AttemptValue = { side: string; numericValue: number | null; textValue: string };
type PracticeExercise = {
  exerciseId: string;
  variantId: string;
  variantName: string;
  reps: number | null;
  seconds: number | null;
  effort: number | null;
  skipped: boolean;
  confirmed: boolean;
};
type PracticeEntry = {
  id: string;
  status: 'completed' | 'partial' | 'not_done';
  blockId: string;
  sessionId: string;
  sessionCode: string;
  note: string;
  completedAt: string | null;
  exercises: PracticeExercise[];
};
type Step = {
  kind: string;
  blockId?: string;
  sessionId?: string;
  sessionCode?: string;
  counts?: Record<string, number>;
};
type Attempt = {
  id: string;
  testId?: string;
  testName?: string;
  status?: string;
  notes?: string;
  recordedAt: string | null;
  unit: string;
  resultType: string;
  protocolVersion: number;
  values: AttemptValue[];
};
type Payload = {
  visible: boolean;
  preview: boolean;
  slug: string;
  nombre: string;
  revision?: number;
  completionsRequired?: number | null;
  start?: { kind: string; blockId?: string; sessionId?: string };
  step?: Step;
  program?: { blocks: Block[]; assessments: Assessment[] };
  logs?: PracticeEntry[];
  preferences?: { exerciseId: string; variantId: string }[];
  onboarding?: { required: boolean; step: string | null };
  attempts?: Attempt[];
};

const timingLabel: Record<string, string> = {
  initial: 'Inicio del programa',
  block_end: 'Al cerrar un bloque',
  final: 'Final del programa',
  custom: 'Otro momento',
};

function formatValue(attempt: Attempt) {
  return attempt.values
    .map((value) => {
      const side = value.side === 'left' ? 'izquierdo' : value.side === 'right' ? 'derecho' : '';
      const amount =
        attempt.resultType === 'text' || value.numericValue == null
          ? value.textValue
          : `${value.numericValue}${attempt.unit ? ` ${attempt.unit}` : ''}`;
      return [side, amount].filter(Boolean).join(': ');
    })
    .filter(Boolean);
}

export default function CourseTrainingExperience({
  slug,
  section,
  initialSessionId = '',
  weekHref = '',
  heading = '',
}: {
  slug: string;
  section: 'entrenamiento' | 'cuerpo';
  initialSessionId?: string;
  weekHref?: string;
  heading?: string;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(initialSessionId);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (initialSessionId) setSelectedId(initialSessionId);
  }, [initialSessionId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento`, { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir el entrenamiento');
        return json as Payload;
      })
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, version]);

  const blocks = data?.program?.blocks || [];
  const dueId = data?.step?.kind === 'sesion' ? data.step.sessionId : data?.start?.sessionId;
  const dueBlockId = data?.step?.kind === 'sesion' ? data.step.blockId : data?.start?.blockId;
  const startBlock = blocks.find((block) => block.id === dueBlockId) || null;
  const startSession = startBlock?.sessions.find((session) => session.id === dueId) || null;
  const selected =
    blocks.flatMap((block) => block.sessions.map((session) => ({ block, session }))).find((item) => item.session.id === selectedId) ||
    (startBlock && startSession ? { block: startBlock, session: startSession } : null);

  if (loading) {
    return <ModuleLibrarySkeleton />;
  }

  return (
    <MainSideBar where="membership" flowLayout>
      <div className="min-h-screen bg-palette-cream pt-16 font-montserrat text-palette-ink">
        {data?.visible && slug !== CUERPO_AUTONOMO_COURSE_SLUG ? (
          <CourseTrainingNav slug={slug} nombre={data.nombre} current={section} preview={data.preview} />
        ) : null}
        <div className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8">
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          {data && !data.visible ? (
            <div className="space-y-4">
              <h1 className={hubSectionTitleOnLight}>{data.nombre}</h1>
              <p className={hubBodyOnLight}>Este curso no tiene un entrenamiento publicado.</p>
              <Link href={cursoContenidoPath(slug)} className="inline-flex text-sm text-palette-ink underline">
                Ir a las clases
              </Link>
            </div>
          ) : null}
          {data?.visible && section === 'entrenamiento' ? (
            <TrainingSection
              slug={slug}
              data={data}
              selected={selected}
              onSelect={setSelectedId}
              onSaved={() => setVersion((current) => current + 1)}
              weekHref={weekHref}
              heading={heading}
            />
          ) : null}
          {data?.visible && section === 'cuerpo' ? <BodySection data={data} /> : null}
        </div>
        <Footer />
      </div>
    </MainSideBar>
  );
}

function estimateMinutes(session: Session) {
  const total = (session.exercises || []).reduce((sum, exercise) => {
    const match = String(exercise.description || '').match(/(\d+)\s*min/i);
    return match ? sum + Number(match[1]) : sum;
  }, 0);
  return total > 0 ? total : null;
}

function TrainingSection({
  slug,
  data,
  selected,
  onSelect,
  onSaved,
  weekHref = '',
  heading = '',
}: {
  slug: string;
  data: Payload;
  selected: { block: Block; session: Session } | null;
  onSelect: (sessionId: string) => void;
  onSaved: () => void;
  weekHref?: string;
  heading?: string;
}) {
  const title = heading || 'Mi entrenamiento';
  const blocks = data.program?.blocks || [];
  const startId = data.step?.kind === 'sesion' ? data.step.sessionId || '' : data.start?.sessionId || '';
  const [view, setView] = useState<'sesion' | 'programa' | 'libre'>('sesion');
  const [overlay, setOverlay] = useState<{ exerciseId: string; variantId: string }[]>([]);
  const mergedPreferences = (() => {
    const map = new Map((data.preferences || []).map((item) => [item.exerciseId, item.variantId]));
    for (const row of overlay) map.set(row.exerciseId, row.variantId);
    return [...map].map(([exerciseId, variantId]) => ({ exerciseId, variantId }));
  })();
  const prep = selected
    ? sessionVariantPreparation(selected.session.exercises || [], mergedPreferences)
    : { pending: [], automatic: [] };
  const autoKey = prep.automatic.map((item) => `${item.exerciseId}:${item.variantId}`).join('|');

  useEffect(() => {
    if (data.onboarding?.required || !selected || prep.pending.length > 0 || prep.automatic.length === 0) return undefined;
    let cancelled = false;
    const known = new Map(mergedPreferences.map((item) => [item.exerciseId, item.variantId]));
    for (const row of prep.automatic) known.set(row.exerciseId, row.variantId);
    const exercises = selected.session.exercises || [];
    const preferences = exercises
      .filter((exercise) => known.has(exercise.id))
      .map((exercise) => ({ exerciseId: exercise.id, variantId: known.get(exercise.id) || '' }));
    fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'preparacion',
        blockId: selected.block.id,
        sessionId: selected.session.id,
        preferences,
      }),
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && Array.isArray(json?.preferences)) {
          setOverlay((current) => {
            const map = new Map(current.map((item) => [item.exerciseId, item.variantId]));
            for (const row of json.preferences) map.set(row.exerciseId, row.variantId);
            return [...map].map(([exerciseId, variantId]) => ({ exerciseId, variantId }));
          });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selected?.session.id, autoKey, slug]);

  if (data.onboarding?.required) {
    return (
      <section className="space-y-4">
        {weekHref ? (
          <Link href={weekHref} className="inline-flex text-sm text-palette-ink underline">
            Volver a Entrenar
          </Link>
        ) : null}
        <h1 className={hubSectionTitleOnLight}>{title}</h1>
        <p className={hubBodyOnLight}>
          Antes de empezar A1 falta completar las evaluaciones iniciales y elegir las variantes de A1, B1 y C1. Las clases siguen disponibles.
        </p>
        <Link href={cursoOnboardingPath(slug)} className="inline-flex rounded-full bg-palette-ink px-4 py-2 text-sm text-palette-cream">
          Continuar el recorrido
        </Link>
      </section>
    );
  }

  if (data.start?.kind === 'sin-bloques' || blocks.length === 0) {
    return (
      <section className="space-y-3">
        <h1 className={hubSectionTitleOnLight}>{title}</h1>
        <p className={hubBodyOnLight}>Este programa todavía no tiene bloques publicados.</p>
      </section>
    );
  }

  if (data.start?.kind === 'sin-sesiones' || !selected) {
    return (
      <section className="space-y-6">
        <h1 className={hubSectionTitleOnLight}>{title}</h1>
        <p className={hubBodyOnLight}>Hay bloques publicados, pero todavía no tienen sesiones.</p>
        <BlockList blocks={blocks} startId="" selectedId="" logs={[]} onSelect={onSelect} />
      </section>
    );
  }

  const pending = (selected.session.exercises || []).length === 0;
  const counts = data.step?.counts || {};
  const progress = Object.entries(counts);
  const required = data.completionsRequired || null;
  const minutes = estimateMinutes(selected.session);
  const sameBlock = data.step?.blockId === selected.block.id;
  const progressLabel = sameBlock && progress.length > 0
    ? progress.map(([code, count]) => `${code} ${count}${required ? `/${required}` : ''}`).join(' · ')
    : selected.block.title;
  const statusLabel: Record<string, string> = {
    completed: 'completa',
    partial: 'parcial',
    not_done: 'no realizada',
  };
  const sessionTitle = selected.session.code && !selected.session.title.startsWith(selected.session.code)
    ? `${selected.session.code} — ${selected.session.title}`
    : selected.session.title;

  if (view === 'programa' || pending) {
    return (
      <section className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={hubSectionTitleOnLight}>{heading ? heading : 'Ver mi programa'}</h1>
          <div className="flex flex-wrap gap-2">
            {weekHref ? (
              <Link href={weekHref} className="rounded-full border border-palette-ink/20 px-4 py-2 text-sm text-palette-ink">
                Volver a Entrenar
              </Link>
            ) : null}
            {pending ? null : (
              <button type="button" onClick={() => setView('sesion')} className="rounded-full bg-palette-ink px-4 py-2 text-sm text-palette-cream">
                Volver al entrenamiento
              </button>
            )}
          </div>
        </div>
        <p className={hubBodyOnLight}>
          {selected.block.title}
          {progress.length > 0 ? ` · ${progressLabel}` : ''}
        </p>
        {pending ? <p className={hubBodyMutedOnLight}>Esta sesión todavía no tiene ejercicios publicados.</p> : null}
        <BlockList
          blocks={blocks}
          startId={startId}
          selectedId={selected.session.id}
          logs={data.logs || []}
          onSelect={(sessionId) => {
            onSelect(sessionId);
            setView('sesion');
          }}
        />
        {(data.logs || []).length > 0 ? (
          <div className="space-y-2">
            <h2 className={hubBlockTitleOnLight}>Entrenamientos registrados</h2>
            <ul className="space-y-2">
              {(data.logs || []).map((log) => (
                <li key={log.id} className="rounded-lg bg-white/70 px-4 py-3 text-sm text-palette-ink">
                  {log.sessionCode || 'Sesión'} · {statusLabel[log.status] || log.status}
                  {log.completedAt ? ` · ${new Date(log.completedAt).toLocaleDateString('es-AR')}` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    );
  }

  if (prep.pending.length > 0) {
    return (
      <>
        {weekHref ? (
          <p className="mb-4">
            <Link href={weekHref} className="text-sm text-palette-ink underline">
              Volver a Entrenar
            </Link>
          </p>
        ) : null}
      <CourseSessionPrep
        slug={slug}
        sessionTitle={sessionTitle}
        exercises={prep.pending}
        onProgram={() => setView('programa')}
        onReady={async (choices) => {
          const map = new Map(mergedPreferences.map((item) => [item.exerciseId, item.variantId]));
          for (const row of choices) map.set(row.exerciseId, row.variantId);
          const preferences = (selected.session.exercises || [])
            .map((exercise) => ({ exerciseId: exercise.id, variantId: map.get(exercise.id) || '' }))
            .filter((row) => row.variantId);
          const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/entrenamiento`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              kind: 'preparacion',
              blockId: selected.block.id,
              sessionId: selected.session.id,
              preferences,
            }),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || 'No se pudieron guardar las variantes');
          const saved = Array.isArray(json.preferences) ? json.preferences : preferences;
          setOverlay((current) => {
            const next = new Map(current.map((item) => [item.exerciseId, item.variantId]));
            for (const row of saved) next.set(row.exerciseId, row.variantId);
            return [...next].map(([exerciseId, variantId]) => ({ exerciseId, variantId }));
          });
          setView('sesion');
        }}
      />
      </>
    );
  }

  return (
    <CourseSessionPractice
      key={`${selected.session.id}-${view}`}
      slug={slug}
      blockId={selected.block.id}
      sessionId={selected.session.id}
      sessionTitle={sessionTitle}
      mode={view === 'libre' ? 'libre' : 'guiado'}
      exercises={selected.session.exercises || []}
      preferences={mergedPreferences}
      onPreference={(exerciseId, variantId) => {
        setOverlay((current) => {
          const map = new Map(current.map((item) => [item.exerciseId, item.variantId]));
          map.set(exerciseId, variantId);
          return [...map].map(([id, value]) => ({ exerciseId: id, variantId: value }));
        });
      }}
      history={data.logs || []}
      minutes={minutes}
      blockTitle={selected.block.title}
      onProgram={() => setView('programa')}
      onSelf={() => setView('libre')}
      onSaved={onSaved}
      onExit={() => setView('sesion')}
    />
  );
}

function BlockList({
  blocks,
  startId,
  selectedId,
  logs,
  onSelect,
}: {
  blocks: Block[];
  startId: string;
  selectedId: string;
  logs: PracticeEntry[];
  onSelect: (sessionId: string) => void;
}) {
  return (
    <div className="space-y-4">
      <h2 className={hubBlockTitleOnLight}>Bloques</h2>
      <div className="grid gap-4 sm:grid-cols-2">
      {blocks.map((block) => (
        <article key={block.id} className="flex flex-col gap-3 rounded-lg border border-palette-stone/20 bg-white p-4">
          <div>
            <h3 className="text-sm font-semibold text-palette-ink">{block.title}</h3>
            {block.durationHint ? <p className={hubMetaOnLight}>{block.durationHint}</p> : null}
          </div>
          {block.sessions.length === 0 ? <p className={hubMetaOnLight}>Sin sesiones</p> : null}
          <div className="grid grid-cols-3 gap-2">
            {block.sessions.map((session) => {
              const active = session.id === selectedId;
              const completed = logs.filter((log) => log.sessionId === session.id && log.status === 'completed').length;
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onSelect(session.id)}
                  className={
                    active
                      ? 'flex min-h-[4.5rem] flex-col items-start justify-center rounded-lg bg-palette-ink px-2 py-2 text-left text-palette-cream'
                      : 'flex min-h-[4.5rem] flex-col items-start justify-center rounded-lg border border-palette-stone/20 px-2 py-2 text-left text-palette-ink'
                  }
                >
                  <span className="text-sm font-semibold">{session.code || 'Sesión'}</span>
                  <span className="text-xs leading-snug">{session.title}</span>
                  {session.id === startId ? <span className="text-[11px]">Próxima</span> : null}
                  {completed > 0 ? <span className="text-[11px]">{completed} completa{completed === 1 ? '' : 's'}</span> : null}
                </button>
              );
            })}
          </div>
        </article>
      ))}
      </div>
    </div>
  );
}

function BodySection({ data }: { data: Payload }) {
  const assessments = data.program?.assessments || [];
  const attempts = data.attempts || [];

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <h1 className={hubSectionTitleOnLight}>{data.slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi cuerpo'}</h1>
        <p className={hubBodyOnLight}>
          Las evaluaciones quedan guardadas para compararlas más adelante. No hay gráficos calculados.
        </p>
      </div>
      <div className="space-y-3">
        <h2 className={hubBlockTitleOnLight}>Evaluaciones de la revisión publicada</h2>
        {assessments.length === 0 ? (
          <p className={hubBodyMutedOnLight}>Esta revisión no tiene evaluaciones publicadas.</p>
        ) : (
          assessments.map((item) => (
            <article key={item.id} className="rounded-lg border border-palette-stone/20 bg-white p-4">
              <p className="text-sm font-semibold text-palette-ink">{item.name}</p>
              <p className={hubMetaOnLight}>
                {timingLabel[item.timing] || 'Momento sin definir'}
                {item.blockTitle ? ` · ${item.blockTitle}` : ''}
              </p>
            </article>
          ))
        )}
      </div>
      <div className="space-y-3">
        <h2 className={hubBlockTitleOnLight}>Mediciones</h2>
        {attempts.length === 0 ? (
          <p className="rounded-lg border border-palette-stone/20 bg-white px-4 py-3 text-sm text-palette-ink">
            Todavía no hay mediciones.
          </p>
        ) : (
          attempts.map((attempt) => (
            <article key={attempt.id} className="rounded-lg border border-palette-stone/20 bg-white p-4">
              <p className="text-sm text-palette-ink">
                {attempt.testName || 'Evaluación'}
                {attempt.recordedAt
                  ? ` · ${new Date(attempt.recordedAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}`
                  : ''}
                {` · protocolo ${attempt.protocolVersion}`}
              </p>
              <p className={hubBodyOnLight}>
                {attempt.status === 'not_performed' ? 'No realizada' : formatValue(attempt).join(' · ') || 'Sin valor cargado'}
              </p>
              {attempt.notes ? <p className={hubMetaOnLight}>{attempt.notes}</p> : null}
            </article>
          ))
        )}
      </div>
    </section>
  );
}
