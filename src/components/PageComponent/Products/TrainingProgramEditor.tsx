'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AdmimDashboardLayout from '../../AdmimDashboardLayout';
import { AdminButton } from '../../admin/AdminButton';
import { adminFormFieldClass, adminFormFieldHeightClass, adminFormLabelClass } from '../../admin/formClasses';
import { toast } from '../../../hooks/useToast';
import { listPublishIssues } from '../../../lib/training/trainingOnboarding.mjs';
import TrainingEditorWorkout from './TrainingEditorWorkout';

const fieldClass = adminFormFieldHeightClass;
const areaClass = `${adminFormFieldClass} min-h-[4.5rem] py-2`;
const selectClass = adminFormFieldHeightClass;

type Variant = { id: string; name: string; prescription: string; rest: string; demoVideoId: string; demoVideoKey?: string; previewVideoKey?: string };
type Exercise = { id: string; order: number; name: string; description: string; variants: Variant[] };
type Session = { id: string; order: number; code: string; title: string; videoId: string; exercises: Exercise[] };
type Block = { id: string; order: number; title: string; durationHint: string; sessions: Session[] };
type ResultType = 'number' | 'text' | 'count' | 'scale';
type Laterality = 'none' | 'bilateral';
type Assessment = {
  id: string;
  name: string;
  instructions: string;
  videoId: string;
  resultType: ResultType;
  unit: string;
  laterality: Laterality;
  conditions: string;
  comparabilityNote: string;
  required: boolean;
  blockId: string;
  timing: 'initial' | 'block_end' | 'final' | 'custom';
  protocolVersion: number;
};
type TrainingTest = {
  id: string;
  name: string;
  objective: string;
  instructions: string;
  videoId: string;
  resultType: ResultType;
  unit: string;
  laterality: Laterality;
  conditions: string;
  comparabilityNote: string;
  required: boolean;
  protocolVersion: number;
};
type Battery = { id: string; name: string; testIds: string[] };
type Moment = { id: string; batteryId: string; timing: 'initial' | 'block_end' | 'final'; blockId: string };
type AdvanceRules = {
  sessionCodes: string[];
  completionsRequiredPerSession: number | null;
  advanceByCalendar: boolean;
  unlockAssessmentOnBlockComplete: boolean;
  assessmentBlocksNextBlock: boolean;
};
type Draft = {
  blocks: Block[];
  assessments: Assessment[];
  tests: TrainingTest[];
  batteries: Battery[];
  moments: Moment[];
  advanceRules: AdvanceRules;
};

function uid() {
  return crypto.randomUUID();
}

function emptyTest(): TrainingTest {
  return {
    id: uid(),
    name: '',
    objective: '',
    instructions: '',
    videoId: '',
    resultType: 'text',
    unit: '',
    laterality: 'none',
    conditions: '',
    comparabilityNote: '',
    required: false,
    protocolVersion: 1,
  };
}

type PublishIssue = { area?: string; message: string; blockId?: string; sessionId?: string };

const ISSUE_SECTIONS = [
  { id: 'entrenamientos', label: 'Entrenamientos' },
  { id: 'evaluaciones', label: 'Evaluaciones' },
  { id: 'configuracion', label: 'Configuración' },
] as const;

function PublishChecklist({ issues, onOpen }: { issues: PublishIssue[]; onOpen: (issue: PublishIssue) => void }) {
  return (
    <section className="overflow-hidden rounded-[var(--admin-radius-lg)] border border-[var(--admin-border)] bg-[var(--admin-surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--admin-border)] bg-[var(--admin-warning-bg)] px-4 py-3">
        <h2 className="text-sm font-semibold text-[var(--admin-fg)]">Antes de publicar</h2>
        <span className="rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 py-0.5 text-xs text-[var(--admin-muted)]">
          {issues.length}
        </span>
      </div>
      <div className="divide-y divide-[var(--admin-border)]">
        {ISSUE_SECTIONS.map((section) => {
          const items = issues.filter((issue) => (issue.area || 'entrenamientos') === section.id);
          if (!items.length) return null;
          const groups = new Map<string, PublishIssue[]>();
          for (const issue of items) {
            const parts = issue.message.split(' · ');
            const place = parts.length > 1 ? parts[0] : '';
            const text = parts.length > 1 ? parts.slice(1).join(' · ') : issue.message;
            const rows = groups.get(place) || [];
            rows.push({ ...issue, message: text });
            groups.set(place, rows);
          }
          return (
            <div key={section.id} className="px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--admin-muted)]">{section.label}</p>
              <div className="mt-2 space-y-3">
                {[...groups.entries()].map(([place, rows]) => (
                  <div key={place || section.id}>
                    {place ? <p className="mb-1 text-sm font-medium text-[var(--admin-fg)]">{place}</p> : null}
                    <ul className="space-y-1">
                      {rows.map((issue, index) => (
                        <li key={`${place}-${issue.message}-${index}`}>
                          <button
                            type="button"
                            onClick={() => onOpen(issue)}
                            className="flex w-full items-start gap-2 rounded-[var(--admin-radius)] px-2 py-1.5 text-left text-sm text-[var(--admin-fg)] hover:bg-[var(--admin-hover)]"
                          >
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--admin-warning)]" />
                            <span>{issue.message}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function asDraft(value: unknown): Draft {
  const raw = value && typeof value === 'object' ? (value as Partial<Draft>) : {};
  const rules = raw.advanceRules;
  return {
    blocks: Array.isArray(raw.blocks) ? raw.blocks : [],
    assessments: Array.isArray(raw.assessments) ? raw.assessments : [],
    tests: Array.isArray(raw.tests) ? raw.tests : [],
    batteries: Array.isArray(raw.batteries) ? raw.batteries : [],
    moments: Array.isArray(raw.moments) ? raw.moments : [],
    advanceRules: {
      sessionCodes: Array.isArray(rules?.sessionCodes) ? rules.sessionCodes : [],
      completionsRequiredPerSession:
        typeof rules?.completionsRequiredPerSession === 'number' ? rules.completionsRequiredPerSession : null,
      advanceByCalendar: false,
      unlockAssessmentOnBlockComplete: rules?.unlockAssessmentOnBlockComplete !== false,
      assessmentBlocksNextBlock: rules?.assessmentBlocksNextBlock === true,
    },
  };
}

function move<T>(list: T[], index: number, direction: -1 | 1) {
  const next = index + direction;
  if (next < 0 || next >= list.length) return list;
  const copy = list.slice();
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}

export default function TrainingProgramEditor({ productId }: { productId: string }) {
  const [nombre, setNombre] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [codesText, setCodesText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'entrenamientos' | 'evaluaciones' | 'configuracion'>('entrenamientos');
  const [enabled, setEnabled] = useState(true);
  const [showLegacy, setShowLegacy] = useState(false);
  const [focus, setFocus] = useState<{ blockId?: string; sessionId?: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/training-program?productId=${encodeURIComponent(productId)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir el programa');
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        const next = asDraft(json.program?.draft);
        setNombre(json.product?.nombre || 'Curso');
        setSlug(json.product?.slug || '');
        setEnabled(json.product?.entrenamientoHabilitado === true);
        setStatus(json.program?.status === 'published' ? 'published' : 'draft');
        setRevision(Number(json.program?.revision) || 0);
        setDraft(next);
        setCodesText(next.advanceRules.sessionCodes.join(', '));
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
  }, [productId]);

  function patchRules(partial: Partial<AdvanceRules>) {
    setDraft((current) =>
      current ? { ...current, advanceRules: { ...current.advanceRules, ...partial } } : current
    );
  }

  function updateTest(index: number, partial: Partial<TrainingTest>) {
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        tests: current.tests.map((item, i) => (i === index ? { ...item, ...partial } : item)),
      };
    });
  }

  function updateBattery(index: number, partial: Partial<Battery>) {
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        batteries: current.batteries.map((item, i) => (i === index ? { ...item, ...partial } : item)),
      };
    });
  }

  function updateMoment(index: number, partial: Partial<Moment>) {
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        moments: current.moments.map((item, i) => (i === index ? { ...item, ...partial } : item)),
      };
    });
  }

  async function send(method: 'PUT' | 'POST', body: Record<string, unknown>) {
    if (!draft) return;
    setSaving(true);
    setError('');
    setNotice('');
    const payloadDraft = {
      ...draft,
      advanceRules: {
        ...draft.advanceRules,
        sessionCodes: codesText.split(',').map((code) => code.trim()).filter(Boolean),
      },
    };
    try {
      const res = await fetch('/api/admin/training-program', {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, draft: payloadDraft, ...body }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      const next = asDraft(json.program?.draft);
      setDraft(next);
      setCodesText(next.advanceRules.sessionCodes.join(', '));
      setStatus(json.program?.status === 'published' ? 'published' : 'draft');
      setRevision(Number(json.program?.revision) || 0);
      if (typeof json.entrenamientoHabilitado === 'boolean') setEnabled(json.entrenamientoHabilitado);
      const message = json.message || 'Listo';
      setNotice(message);
      toast.success(message);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function setTrainingEnabled(nextEnabled: boolean) {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/training-program', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, action: 'enabled', enabled: nextEnabled }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo cambiar el entrenamiento');
      setEnabled(json.entrenamientoHabilitado === true);
      const message = json.message || 'Listo';
      setNotice(message);
      toast.success(message);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const publishIssues = draft ? listPublishIssues(draft) : [];

  return (
    <AdmimDashboardLayout>
      <div className="mx-auto w-full max-w-3xl px-4 py-8 text-[var(--admin-fg)]">
        <Link href={`/admin/productos/editar-producto/${productId}`} className="text-sm text-[var(--admin-fg)] underline">
          Volver a la ficha del curso
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-[var(--admin-fg)]">Programa de entrenamiento</h1>
        <p className="mt-1 text-sm text-[var(--admin-muted)]">
          {nombre} · {status === 'published' ? `Publicado, revisión ${revision}` : `Borrador${revision ? ` · última revisión ${revision}` : ''}`}
        </p>
        {slug === 'cuerpo-autonomo' ? (
          <p className="mt-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3 text-sm text-[var(--admin-fg)]">
            Las clases de Escuela se editan en{' '}
            <Link href="/admin/escuela-entrenamientos" className="underline">
              Entrenamientos de Escuela
            </Link>
            . Esta ficha conserva el historial interactivo y las evaluaciones físicas.
          </p>
        ) : null}
        <p className="mt-2 text-sm text-[var(--admin-muted)]">
          Publicar crea una revisión nueva. Los registros de alumnos quedan en la revisión con la que se anotaron.
          Mover alumnos a una revisión nueva queda para más adelante y no borra ese historial.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {([
            ['entrenamientos', 'Entrenamientos'],
            ['evaluaciones', 'Evaluaciones'],
            ['configuracion', 'Configuración'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`rounded-full px-4 py-2 text-sm ${tab === id ? 'bg-[var(--admin-fg)] text-[var(--admin-bg)]' : 'border border-[var(--admin-border)] text-[var(--admin-fg)]'}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? <p className="mt-6 text-sm text-[var(--admin-muted)]">Cargando programa…</p> : null}
        {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
        {notice ? <p className="mt-4 text-sm text-[var(--admin-fg)]">{notice}</p> : null}

        {draft ? (
          <div className="mt-6 space-y-8">
            {tab === 'configuracion' ? (
            <section className="space-y-3 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
              <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Entrenamiento del curso</h2>
              <label className="flex items-center gap-2 text-sm text-[var(--admin-fg)]">
                <input
                  type="checkbox"
                  className="h-4 w-4 bg-[var(--admin-input-bg)] text-[var(--admin-input-fg)]"
                  checked={enabled}
                  disabled={saving}
                  onChange={(e) => setTrainingEnabled(e.target.checked)}
                />
                Este curso incluye entrenamiento
              </label>
              <p className="text-sm text-[var(--admin-muted)]">
                Si lo apagás, el alumno no ve las secciones de entrenamiento. El programa, los registros y las evaluaciones quedan guardados.
              </p>
            </section>
            ) : null}
            {tab === 'configuracion' ? (
            <section className="space-y-3 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
              <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Reglas de progresión y seguimiento</h2>
              <p className="text-sm text-[var(--admin-muted)]">
                Definen cuántas veces hay que completar cada sesión para cerrar el bloque y si una evaluación frena el siguiente. Los días de calendario no cierran un bloque. Quedan en el borrador hasta que publiques.
              </p>
              <label className="block">
                <span className={adminFormLabelClass}>Códigos de sesión, separados por coma</span>
                <input
                  value={codesText}
                  onChange={(e) => setCodesText(e.target.value)}
                  placeholder="Por ejemplo A, B, C"
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className={adminFormLabelClass}>Veces que hay que completar cada código para cerrar el bloque</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={draft.advanceRules.completionsRequiredPerSession ?? ''}
                  onChange={(e) =>
                    patchRules({
                      completionsRequiredPerSession: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  placeholder="Sin definir"
                  className={fieldClass}
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-[var(--admin-fg)]">
                <input
                  type="checkbox"
                  className="h-4 w-4 bg-[var(--admin-input-bg)] text-[var(--admin-input-fg)]"
                  checked={draft.advanceRules.unlockAssessmentOnBlockComplete}
                  onChange={(e) => patchRules({ unlockAssessmentOnBlockComplete: e.target.checked })}
                />
                Al terminar el bloque, la evaluación queda pendiente
              </label>
              <label className="flex items-center gap-2 text-sm text-[var(--admin-fg)]">
                <input
                  type="checkbox"
                  className="h-4 w-4 bg-[var(--admin-input-bg)] text-[var(--admin-input-fg)]"
                  checked={draft.advanceRules.assessmentBlocksNextBlock}
                  onChange={(e) => patchRules({ assessmentBlocksNextBlock: e.target.checked })}
                />
                La evaluación pendiente frena el bloque siguiente
              </label>
            </section>
            ) : null}

            {tab === 'entrenamientos' ? (
            <TrainingEditorWorkout
              blocks={draft.blocks}
              focus={focus}
              onChange={(blocks) => setDraft({ ...draft, blocks })}
            />
            ) : null}

            {tab === 'evaluaciones' ? (
            <>
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Pruebas</h2>
                <AdminButton variant="secondary" size="sm" onClick={() => setDraft({ ...draft, tests: [...draft.tests, emptyTest()] })}>
                  Agregar prueba
                </AdminButton>
              </div>
              <p className="text-sm text-[var(--admin-muted)]">
                Cada prueba se define una sola vez y puede entrar en varias baterías. El protocolo y la unidad quedan vacíos hasta que los definas.
              </p>
              {draft.tests.length === 0 ? <p className="text-sm text-[var(--admin-muted)]">Todavía no hay pruebas.</p> : null}
              {draft.tests.map((test, index) => (
                <article key={test.id} className="space-y-2 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                  <label className="block">
                    <span className={adminFormLabelClass}>Nombre</span>
                    <input value={test.name} onChange={(e) => updateTest(index, { name: e.target.value })} className={fieldClass} placeholder="Nombre de la prueba" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Objetivo</span>
                    <input value={test.objective || ''} onChange={(e) => updateTest(index, { objective: e.target.value })} className={fieldClass} placeholder="Para qué sirve esta evaluación" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Instrucciones</span>
                    <textarea value={test.instructions} onChange={(e) => updateTest(index, { instructions: e.target.value })} className={areaClass} placeholder="Cómo se toma" />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className={adminFormLabelClass}>Tipo de resultado</span>
                      <select value={test.resultType} onChange={(e) => updateTest(index, { resultType: e.target.value as ResultType })} className={selectClass}>
                        <option value="number">Número</option>
                        <option value="count">Repeticiones</option>
                        <option value="text">Texto</option>
                        <option value="scale">Escala</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Unidad</span>
                      <input value={test.unit} onChange={(e) => updateTest(index, { unit: e.target.value })} className={fieldClass} placeholder="cm, repeticiones…" />
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Lateralidad</span>
                      <select value={test.laterality} onChange={(e) => updateTest(index, { laterality: e.target.value as Laterality })} className={selectClass}>
                        <option value="none">Sin lado</option>
                        <option value="bilateral">Ambos lados</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Versión del protocolo</span>
                      <input type="number" min={1} value={test.protocolVersion} onChange={(e) => updateTest(index, { protocolVersion: Number(e.target.value) || 1 })} className={fieldClass} />
                    </label>
                  </div>
                  <label className="block">
                    <span className={adminFormLabelClass}>Video (Vimeo)</span>
                    <input value={test.videoId} onChange={(e) => updateTest(index, { videoId: e.target.value })} className={fieldClass} placeholder="Id numérico" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Condiciones de la prueba</span>
                    <textarea value={test.conditions} onChange={(e) => updateTest(index, { conditions: e.target.value })} className={areaClass} placeholder="Qué tiene que ser igual para comparar" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Nota de comparabilidad</span>
                    <textarea value={test.comparabilityNote} onChange={(e) => updateTest(index, { comparabilityNote: e.target.value })} className={areaClass} placeholder="Cuándo dos mediciones se pueden comparar" />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[var(--admin-fg)]">
                    <input type="checkbox" className="h-4 w-4 bg-[var(--admin-input-bg)] text-[var(--admin-input-fg)]" checked={test.required === true} onChange={(e) => updateTest(index, { required: e.target.checked })} />
                    Obligatoria en el inicio. No se puede publicar sin instrucciones y video.
                  </label>
                  <AdminButton variant="destructive" size="sm" onClick={() => setDraft({ ...draft, tests: draft.tests.filter((_, i) => i !== index), batteries: draft.batteries.map((battery) => ({ ...battery, testIds: battery.testIds.filter((id) => id !== test.id) })) })}>
                    Quitar prueba
                  </AdminButton>
                </article>
              ))}
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Baterías</h2>
                <AdminButton variant="secondary" size="sm" onClick={() => setDraft({ ...draft, batteries: [...draft.batteries, { id: uid(), name: '', testIds: [] }] })}>
                  Agregar batería
                </AdminButton>
              </div>
              <p className="text-sm text-[var(--admin-muted)]">
                Una batería elige pruebas y el orden. Puede quedar vacía.
              </p>
              {draft.batteries.length === 0 ? <p className="text-sm text-[var(--admin-muted)]">Todavía no hay baterías.</p> : null}
              {draft.batteries.map((battery, index) => (
                <article key={battery.id} className="space-y-3 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                  <label className="block">
                    <span className={adminFormLabelClass}>Nombre</span>
                    <input value={battery.name} onChange={(e) => updateBattery(index, { name: e.target.value })} className={fieldClass} placeholder="Completa, breve…" />
                  </label>
                  {battery.testIds.length === 0 ? <p className="text-sm text-[var(--admin-muted)]">Esta batería no tiene pruebas.</p> : null}
                  {battery.testIds.map((testId, testIndex) => {
                    const test = draft.tests.find((item) => item.id === testId);
                    return (
                      <div key={testId} className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-[var(--admin-fg)]">{test?.name || 'Prueba sin nombre'}</span>
                        <AdminButton variant="ghost" size="sm" onClick={() => updateBattery(index, { testIds: move(battery.testIds, testIndex, -1) })}>Subir</AdminButton>
                        <AdminButton variant="ghost" size="sm" onClick={() => updateBattery(index, { testIds: move(battery.testIds, testIndex, 1) })}>Bajar</AdminButton>
                        <AdminButton variant="destructive" size="sm" onClick={() => updateBattery(index, { testIds: battery.testIds.filter((id) => id !== testId) })}>Quitar</AdminButton>
                      </div>
                    );
                  })}
                  <select
                    className={selectClass}
                    value=""
                    onChange={(e) => {
                      const testId = e.target.value;
                      if (!testId || battery.testIds.includes(testId)) return;
                      updateBattery(index, { testIds: [...battery.testIds, testId] });
                    }}
                  >
                    <option value="">Agregar una prueba</option>
                    {draft.tests.filter((test) => !battery.testIds.includes(test.id)).map((test) => (
                      <option key={test.id} value={test.id}>{test.name || 'Prueba sin nombre'}</option>
                    ))}
                  </select>
                  <AdminButton variant="destructive" size="sm" onClick={() => setDraft({ ...draft, batteries: draft.batteries.filter((_, i) => i !== index), moments: draft.moments.map((moment) => moment.batteryId === battery.id ? { ...moment, batteryId: '' } : moment) })}>
                    Quitar batería
                  </AdminButton>
                </article>
              ))}
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Momentos</h2>
                <AdminButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setDraft({ ...draft, moments: [...draft.moments, { id: uid(), batteryId: draft.batteries[0]?.id || '', timing: 'initial', blockId: '' }] })}
                >
                  Agregar momento
                </AdminButton>
              </div>
              <p className="text-sm text-[var(--admin-muted)]">
                El momento dice cuándo se presenta una batería: al inicio, al cerrar un bloque o al final del programa.
              </p>
              {draft.moments.length === 0 ? <p className="text-sm text-[var(--admin-muted)]">Todavía no hay momentos.</p> : null}
              {draft.moments.map((moment, index) => (
                <article key={moment.id} className="space-y-2 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className={adminFormLabelClass}>Batería</span>
                      <select value={moment.batteryId} onChange={(e) => updateMoment(index, { batteryId: e.target.value })} className={selectClass}>
                        <option value="">Elegí una batería</option>
                        {draft.batteries.map((battery) => (
                          <option key={battery.id} value={battery.id}>{battery.name || 'Batería sin nombre'}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Cuándo</span>
                      <select
                        value={moment.timing}
                        onChange={(e) => {
                          const timing = e.target.value as Moment['timing'];
                          updateMoment(index, { timing, blockId: timing === 'block_end' ? moment.blockId : '' });
                        }}
                        className={selectClass}
                      >
                        <option value="initial">Inicio del programa</option>
                        <option value="block_end">Al cerrar un bloque</option>
                        <option value="final">Final del programa</option>
                      </select>
                    </label>
                    {moment.timing === 'block_end' ? (
                      <label className="block sm:col-span-2">
                        <span className={adminFormLabelClass}>Bloque</span>
                        <select value={moment.blockId} onChange={(e) => updateMoment(index, { blockId: e.target.value })} className={selectClass}>
                          <option value="">Elegí un bloque</option>
                          {draft.blocks.map((block) => (
                            <option key={block.id} value={block.id}>{block.title || 'Bloque sin título'}</option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                  </div>
                  <AdminButton variant="destructive" size="sm" onClick={() => setDraft({ ...draft, moments: draft.moments.filter((_, i) => i !== index) })}>
                    Quitar momento
                  </AdminButton>
                </article>
              ))}
            </section>
            </>
            ) : null}

            {tab === 'configuracion' ? (
            <section className="space-y-3 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
              <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Onboarding de entrenamiento</h2>
              <p className="text-sm text-[var(--admin-muted)]">
                Usa la batería del momento inicial. Las pruebas obligatorias hay que responderlas antes de A1. El alumno lo ve recién cuando publicás una revisión completa. Apagar el entrenamiento no borra estas pruebas ni los resultados.
              </p>
              {(() => {
                const initial = draft.moments.find((moment) => moment.timing === 'initial' && moment.batteryId);
                const battery = draft.batteries.find((item) => item.id === initial?.batteryId);
                const tests = (battery?.testIds || [])
                  .map((id) => draft.tests.find((test) => test.id === id))
                  .filter((test): test is TrainingTest => Boolean(test));
                if (!initial || !battery) {
                  return <p className="text-sm text-[var(--admin-muted)]">Todavía no hay un momento inicial con batería. Se arma en la pestaña Evaluaciones.</p>;
                }
                if (tests.length === 0) {
                  return <p className="text-sm text-[var(--admin-muted)]">La batería del inicio no tiene pruebas.</p>;
                }
                return (
                  <ul className="space-y-2">
                    {tests.map((test) => {
                      const index = draft.tests.findIndex((item) => item.id === test.id);
                      return (
                        <li key={test.id}>
                          <label className="flex items-center gap-2 text-sm text-[var(--admin-fg)]">
                            <input
                              type="checkbox"
                              className="h-4 w-4 bg-[var(--admin-input-bg)] text-[var(--admin-input-fg)]"
                              checked={test.required === true}
                              onChange={(e) => updateTest(index, { required: e.target.checked })}
                            />
                            {test.name || 'Prueba sin nombre'} · {test.required ? 'obligatoria' : 'opcional'}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                );
              })()}
            </section>

            ) : null}

            {tab === 'evaluaciones' ? (
              <button type="button" className="text-sm text-[var(--admin-muted)] underline" onClick={() => setShowLegacy((current) => !current)}>
                {showLegacy ? 'Ocultar evaluaciones anteriores' : `Evaluaciones anteriores (${draft.assessments.length})`}
              </button>
            ) : null}
            {tab === 'evaluaciones' && showLegacy ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Evaluaciones anteriores</h2>
                <p className="text-sm text-[var(--admin-muted)]">
                  Se conservan para los registros que ya las usan. El recorrido actual es Pruebas, baterías y momentos.
                </p>
                <AdminButton
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      assessments: [
                        ...draft.assessments,
                        {
                          id: uid(),
                          name: '',
                          instructions: '',
                          videoId: '',
                          resultType: 'number',
                          unit: '',
                          laterality: 'none',
                          conditions: '',
                          comparabilityNote: '',
                          required: false,
                          blockId: '',
                          timing: 'custom',
                          protocolVersion: 1,
                        },
                      ],
                    })
                  }
                >
                  Agregar evaluación
                </AdminButton>
              </div>
              <p className="text-sm text-[var(--admin-muted)]">
                Se conservan como estaban. Las nuevas se arman con pruebas, baterías y momentos.
              </p>
              {draft.assessments.map((assessment, index) => (
                <article key={assessment.id} className="space-y-2 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                  <label className="block">
                    <span className={adminFormLabelClass}>Nombre</span>
                    <input value={assessment.name} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, name: e.target.value } : item) })} className={fieldClass} placeholder="Nombre de la prueba" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Instrucciones</span>
                    <textarea value={assessment.instructions} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, instructions: e.target.value } : item) })} className={areaClass} placeholder="Cómo se toma" />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className={adminFormLabelClass}>Tipo de resultado</span>
                      <select value={assessment.resultType} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, resultType: e.target.value as Assessment['resultType'] } : item) })} className={selectClass}>
                        <option value="number">Número</option>
                        <option value="count">Repeticiones</option>
                        <option value="text">Texto</option>
                        <option value="scale">Escala</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Unidad</span>
                      <input value={assessment.unit} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, unit: e.target.value } : item) })} className={fieldClass} placeholder="cm, repeticiones…" />
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Lateralidad</span>
                      <select value={assessment.laterality} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, laterality: e.target.value as Assessment['laterality'] } : item) })} className={selectClass}>
                        <option value="none">Sin lado</option>
                        <option value="bilateral">Ambos lados</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Cuándo</span>
                      <select value={assessment.timing} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, timing: e.target.value as Assessment['timing'] } : item) })} className={selectClass}>
                        <option value="initial">Inicial</option>
                        <option value="block_end">Al cerrar un bloque</option>
                        <option value="final">Final del programa</option>
                        <option value="custom">Otro momento</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Bloque relacionado</span>
                      <select value={assessment.blockId} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, blockId: e.target.value } : item) })} className={selectClass}>
                        <option value="">Programa completo</option>
                        {draft.blocks.map((block) => (
                          <option key={block.id} value={block.id}>{block.title || 'Bloque sin título'}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className={adminFormLabelClass}>Versión del protocolo</span>
                      <input type="number" min={1} value={assessment.protocolVersion} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, protocolVersion: Number(e.target.value) || 1 } : item) })} className={fieldClass} />
                    </label>
                  </div>
                  <label className="block">
                    <span className={adminFormLabelClass}>Video (Vimeo)</span>
                    <input value={assessment.videoId} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, videoId: e.target.value } : item) })} className={fieldClass} placeholder="Id numérico" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Condiciones de la prueba</span>
                    <textarea value={assessment.conditions} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, conditions: e.target.value } : item) })} className={areaClass} placeholder="Qué tiene que ser igual para comparar" />
                  </label>
                  <label className="block">
                    <span className={adminFormLabelClass}>Nota de comparabilidad</span>
                    <textarea value={assessment.comparabilityNote} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, comparabilityNote: e.target.value } : item) })} className={areaClass} placeholder="Cuándo dos mediciones se pueden comparar" />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[var(--admin-fg)]">
                    <input type="checkbox" className="h-4 w-4 bg-[var(--admin-input-bg)] text-[var(--admin-input-fg)]" checked={assessment.required} onChange={(e) => setDraft({ ...draft, assessments: draft.assessments.map((item, i) => i === index ? { ...item, required: e.target.checked } : item) })} />
                    Obligatoria en este programa
                  </label>
                  <AdminButton variant="destructive" size="sm" onClick={() => setDraft({ ...draft, assessments: draft.assessments.filter((_, i) => i !== index) })}>
                    Quitar evaluación
                  </AdminButton>
                </article>
              ))}
            </section>

            ) : null}

            {publishIssues.length > 0 ? (
              <PublishChecklist
                issues={publishIssues}
                onOpen={(issue) => {
                  setTab(issue.area === 'evaluaciones' || issue.area === 'configuracion' ? issue.area : 'entrenamientos');
                  setFocus({ blockId: issue.blockId, sessionId: issue.sessionId });
                }}
              />
            ) : (
              <p className="rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-success-bg)] px-4 py-3 text-sm text-[var(--admin-fg)]">
                El borrador tiene los datos que la publicación revisa.
              </p>
            )}
            {notice ? <p className="text-sm font-medium text-[var(--admin-fg)]">{notice}</p> : null}
            {error ? <p className="text-sm font-medium text-red-700">{error}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
              <AdminButton variant="primary" loading={saving} disabled={saving} onClick={() => send('PUT', {})}>
                {saving ? 'Guardando…' : 'Guardar borrador'}
              </AdminButton>
              <AdminButton
                variant="secondary"
                disabled={saving || !enabled || publishIssues.length > 0}
                onClick={() => send('POST', { action: 'publish' })}
              >
                Publicar revisión
              </AdminButton>
              <AdminButton variant="ghost" disabled={saving || status !== 'published'} onClick={() => send('POST', { action: 'unpublish' })}>
                Despublicar
              </AdminButton>
            </div>
          </div>
        ) : null}
      </div>
    </AdmimDashboardLayout>
  );
}
