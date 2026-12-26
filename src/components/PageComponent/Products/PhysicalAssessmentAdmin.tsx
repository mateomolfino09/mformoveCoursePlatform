'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import AdmimDashboardLayout from '../../AdmimDashboardLayout';
import AssessmentVideoField from './AssessmentVideoField';
import AssessmentGoniometer from './AssessmentGoniometer';
import AssessmentExampleEditor from './AssessmentExampleEditor';
import AssessmentComparisonEditor from './AssessmentComparisonEditor';
import AssessmentEvidencePlayer from '../Course/AssessmentEvidencePlayer';
import { PROTOCOL_V2_ANGLES, DEFAULT_TEST_ANGLES } from '../../../lib/physicalAssessment/catalog.mjs';
import { REVIEW_LABEL, evaluationTypeLabel, reviewLabel, reviewStatusOf } from '../../../lib/physicalAssessment/review.mjs';

type Option = { value: string; label: string; shortLabel?: string };
type AngleDef = { id: string; name: string; points: string[]; unit: string };
type Test = {
  id: string;
  order: number;
  name: string;
  instruction: string;
  resultType: string;
  options: Option[];
  demoVideoKey: string;
  previewVideoKey: string;
  demoVideoKeyAlt?: string;
  previewVideoKeyAlt?: string;
  photoEnabled?: boolean;
  block?: string;
  exampleImage?: string;
  exampleBeforeImage?: string;
  exampleAfterImage?: string;
  exampleBeforeLandmarks?: Record<string, { points?: { id: string; x: number; y: number }[]; side?: string; confidence?: number; imageWidth?: number; imageHeight?: number } | undefined>;
  exampleAfterLandmarks?: Record<string, { points?: { id: string; x: number; y: number }[]; side?: string; confidence?: number; imageWidth?: number; imageHeight?: number } | undefined>;
  exampleBeforeAngles?: Record<string, number>;
  exampleAfterAngles?: Record<string, number>;
  angles?: AngleDef[];
  active: boolean;
};
type Question = {
  id: string;
  group: string;
  order: number;
  prompt: string;
  shortLabel?: string;
  active: boolean;
};
type Row = {
  userId: string;
  name: string;
  email: string;
  status: string;
  attempts: {
    id?: string;
    label: string;
    moment?: string;
    status?: string;
    reviewStatus?: string;
    completedAt?: string;
    context?: { trainsNow?: string; goal?: string; discomfort?: string };
    reflection?: string;
    answers?: { promptSnapshot: string; value: string }[];
    results?: { testId: string; photoKey?: string; photos?: { slot?: string; key?: string }[]; videoKey?: string; angles?: Record<string, number> | null; photoMeta?: { bodySide?: string } }[];
  }[];
  mails: { kind: string; sentAt: string; email: string }[];
  manuals?: { moment: string; sequence: number; label: string; opensAt?: string; manual?: boolean }[];
  windows?: { moment: string; sequence: number; label: string; opensAt?: string | null; open?: boolean; completed?: boolean; manual?: boolean }[];
  progress: {
    tests: {
      id?: string;
      name: string;
      resultType: string;
      photoEnabled?: boolean;
      points: { label: string; text?: string; number: number | null; photoKey?: string; photos?: { slot?: string; key?: string }[]; videoKey?: string; angles?: Record<string, number> | null; landmarks?: Record<string, { points?: { id: string; x: number; y: number }[]; side?: string; confidence?: number } | undefined> | null; photoMeta?: { bodySide?: string; width?: number | null; height?: number | null } | null; assessmentId?: string; completedAt?: string | null; comparisonBeforeKey?: string; comparisonAfterKey?: string; comparisonBeforeLandmarks?: Record<string, { points?: { id: string; x: number; y: number }[] } | undefined>; comparisonAfterLandmarks?: Record<string, { points?: { id: string; x: number; y: number }[] } | undefined>; comparisonBeforeAngles?: Record<string, number>; comparisonAfterAngles?: Record<string, number> }[];
    }[];
    perception: { label: string; points: { label: string; number: number | null }[] }[];
  };
};
type Definition = {
  enabled: boolean;
  week12AfterDays: number;
  followUpAfterDays: number;
  introVideoKey: string;
  tests: Test[];
  questions: Question[];
};

const field = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500';
const MAIL_LABEL: Record<string, string> = {
  week_0_invite: 'Evaluación inicial',
  week_0_reminder: 'Recordatorio inicial',
  week_12_open: 'Semana 12',
  week_12_reminder: 'Recordatorio semana 12',
  follow_up_open: 'Seguimiento',
  follow_up_reminder: 'Recordatorio de seguimiento',
};

function angleForPhoto(testId: string, slot = '') {
  const angles = (PROTOCOL_V2_ANGLES[testId as keyof typeof PROTOCOL_V2_ANGLES] || DEFAULT_TEST_ANGLES[testId as keyof typeof DEFAULT_TEST_ANGLES] || [])
    .filter((angle: { unit?: string; points?: string[] }) => angle.unit === 'degrees' && (angle.points || []).length === 3);
  if (testId === 'cadera') {
    const map: Record<string, string> = {
      interna_izquierda: 'hip_ir_left',
      externa_izquierda: 'hip_er_left',
      interna_derecha: 'hip_ir_right',
      externa_derecha: 'hip_er_right',
    };
    return angles.find((angle: { id: string }) => angle.id === map[slot]) || angles[0] || null;
  }
  return angles[0] || null;
}

export default function PhysicalAssessmentAdmin({ productId }: { productId?: string }) {
  const searchParams = useSearchParams();
  const [resolvedProductId, setResolvedProductId] = useState(productId || '');
  const [definition, setDefinition] = useState<Definition | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [pendingInitial, setPendingInitial] = useState(0);
  const [videoSlots, setVideoSlots] = useState<{ lugar: string; key: string; estado: string }[]>([]);
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState('');
  const [reviewFilter, setReviewFilter] = useState('');
  const [days, setDays] = useState<Record<string, string>>({});
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});

  async function load() {
    const query = resolvedProductId ? `productId=${encodeURIComponent(resolvedProductId)}` : 'escuela=1';
    const res = await fetch(`/api/admin/physical-assessment?${query}`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir');
    setDefinition(json.definition);
    setRows(json.rows || []);
    setPendingInitial(json.pendingInitial || 0);
    setVideoSlots(json.videoSlots || []);
    setSlug(json.product?.slug || '');
    if (json.product?.id) setResolvedProductId(json.product.id);
  }

  async function loadPhoto(key: string) {
    if (!slug || !key || photoUrls[key]) return;
    const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto?key=${encodeURIComponent(key)}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.url) setPhotoUrls((current) => ({ ...current, [key]: json.url }));
  }

  async function loadVideo(key: string) {
    if (!slug || !key || videoUrls[key]) return;
    const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/evidencia?key=${encodeURIComponent(key)}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.url) setVideoUrls((current) => ({ ...current, [key]: json.url }));
    else setError(json.error || 'No se pudo abrir el video');
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, [productId, resolvedProductId]);

  useEffect(() => {
    if (!slug || !openId) return;
    const row = rows.find((item) => item.userId === openId);
    const keys = (row?.attempts || []).flatMap((attempt) =>
      (attempt.results || []).map((result) => result.videoKey).filter(Boolean)
    ) as string[];
    keys.forEach((key) => {
      loadVideo(key).catch(() => undefined);
    });
  }, [slug, openId, rows]);

  useEffect(() => {
    const userId = searchParams.get('userId') || '';
    const assessmentId = searchParams.get('assessmentId') || '';
    if (userId) setOpenId(userId);
    if (!assessmentId || !resolvedProductId) return;
    fetch('/api/admin/physical-assessment', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: resolvedProductId, action: 'start-review', assessmentId }),
    }).then(() => load()).catch(() => undefined);
  }, [searchParams, resolvedProductId]);

  const inbox = useMemo(() => rows.flatMap((row) => (
    (row.attempts || [])
      .filter((attempt) => attempt.status === 'completed')
      .map((attempt) => ({
        userId: row.userId,
        name: row.name,
        email: row.email,
        assessmentId: attempt.id || '',
        label: attempt.label,
        moment: attempt.moment || '',
        completedAt: attempt.completedAt,
        reviewStatus: reviewStatusOf(attempt),
      }))
  )).filter((item) => !reviewFilter || item.reviewStatus === reviewFilter), [rows, reviewFilter]);

  function patchTest(id: string, patch: Partial<Test>) {
    setDefinition((current) => current && ({
      ...current,
      tests: current.tests.map((test) => (test.id === id ? { ...test, ...patch } : test)),
    }));
  }

  function patchQuestion(id: string, patch: Partial<Question>) {
    setDefinition((current) => current && ({
      ...current,
      questions: current.questions.map((question) => (question.id === id ? { ...question, ...patch } : question)),
    }));
  }

  async function save() {
    if (!definition) return;
    setError('');
    const res = await fetch('/api/admin/physical-assessment', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: resolvedProductId, ...definition }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'No se pudo guardar');
      return;
    }
    setDefinition(json.definition);
    setNotice('Evaluación guardada.');
  }

  async function action(body: Record<string, unknown>, okMessage: string) {
    setError('');
    const res = await fetch('/api/admin/physical-assessment', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: resolvedProductId, ...body }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'No se pudo completar');
      return;
    }
    setNotice(okMessage);
    await load();
  }

  return (
    <AdmimDashboardLayout>
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 font-montserrat">
        <h1 className="text-2xl font-semibold text-gray-900">Evaluación física</h1>
        <p className="text-sm text-gray-700">Inicial, semana 12 y seguimientos. No es un diagnóstico. Los videos quedan en el bucket privado, con prefijo assessment/, hasta unificarlos con el catálogo de ejercicios. Reemplazar un video cambia solo ese lugar. El archivo anterior sigue en el bucket mientras algún lugar lo use.</p>
        <section className="space-y-2 rounded-2xl bg-white p-4">
          <h2 className="text-lg font-semibold text-gray-900">Mail al alumno</h2>
          <p className="text-sm text-gray-800">Vista previa con los datos TEST de Alumno evaluación TEST. En desarrollo el envío queda en modo prueba.</p>
          <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <a className="text-gray-900 underline" href="/api/admin/escuela-assessment-mail?kind=completed&moment=week_0&scenario=pending" target="_blank" rel="noreferrer">Inicial, fotos pendientes</a>
            <a className="text-gray-900 underline" href="/api/admin/escuela-assessment-mail?kind=completed&moment=week_0&scenario=reviewed" target="_blank" rel="noreferrer">Inicial, ya revisada</a>
            <a className="text-gray-900 underline" href="/api/admin/escuela-assessment-mail?kind=completed&moment=week_0&scenario=skipped" target="_blank" rel="noreferrer">Inicial, pruebas no realizadas</a>
            <a className="text-gray-900 underline" href="/api/admin/escuela-assessment-mail?kind=completed&moment=week_12&scenario=pending" target="_blank" rel="noreferrer">Semana 12</a>
            <a className="text-gray-900 underline" href="/api/admin/escuela-assessment-mail?kind=completed&moment=follow_up&scenario=pending" target="_blank" rel="noreferrer">Seguimiento</a>
            <a className="text-gray-900 underline" href="/api/admin/escuela-assessment-mail?kind=reviewed&moment=week_0" target="_blank" rel="noreferrer">Mediciones disponibles</a>
          </p>
        </section>
        <section className="space-y-3 rounded-2xl bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Bandeja de revisión</h2>
            <select
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              value={reviewFilter}
              onChange={(event) => setReviewFilter(event.target.value)}
            >
              <option value="">Todas</option>
              <option value="pending">{REVIEW_LABEL.pending}</option>
              <option value="in_review">{REVIEW_LABEL.in_review}</option>
              <option value="reviewed">{REVIEW_LABEL.reviewed}</option>
            </select>
          </div>
          <p className="text-sm text-gray-700">El alumno completa la evaluación. La revisión administrativa es un estado aparte.</p>
          {inbox.length ? inbox.map((item) => (
            <article key={`${item.userId}-${item.assessmentId}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3">
              <div>
                <p className="font-medium text-gray-900">{item.name || item.email}</p>
                <p className="text-sm text-gray-600">
                  {item.email} · {evaluationTypeLabel(item.moment)} · {item.completedAt ? new Date(item.completedAt).toLocaleString('es-AR') : ''}
                </p>
                <p className="text-sm text-gray-800">{reviewLabel(item.reviewStatus)}</p>
              </div>
              <button
                type="button"
                className="rounded-full border border-gray-900 px-3 py-2 text-sm text-gray-900"
                onClick={() => {
                  setOpenId(item.userId);
                  if (item.assessmentId) action({ action: 'start-review', assessmentId: item.assessmentId }, 'Evaluación en revisión.');
                }}
              >
                Abrir evaluación
              </button>
            </article>
          )) : <p className="text-sm text-gray-600">Todavía no hay evaluaciones completadas para revisar.</p>}
        </section>
        {videoSlots.length ? (
          <div className="overflow-x-auto rounded-2xl bg-white">
            <table className="w-full text-left text-sm text-gray-900">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2 font-medium">Lugar</th>
                  <th className="px-3 py-2 font-medium">Clave</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {videoSlots.map((slot) => (
                  <tr key={slot.lugar} className="border-b border-gray-100">
                    <td className="px-3 py-2">{slot.lugar}</td>
                    <td className="px-3 py-2 font-mono text-xs">{slot.key || '—'}</td>
                    <td className="px-3 py-2">{slot.estado}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {notice ? <p className="text-sm text-gray-900">{notice}</p> : null}
        {definition ? (
          <section className="space-y-4 rounded-2xl bg-white p-4">
            <label className="flex items-center gap-2 text-sm text-gray-900">
              <input type="checkbox" className="bg-white text-gray-900" checked={definition.enabled} onChange={(event) => setDefinition({ ...definition, enabled: event.target.checked })} />
              Visible para los alumnos de este curso
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm text-gray-900">Días desde la evaluación inicial hasta la semana 12
                <input className={`${field} mt-1`} inputMode="numeric" value={definition.week12AfterDays} onChange={(event) => setDefinition({ ...definition, week12AfterDays: Number(event.target.value) })} />
              </label>
              <label className="block text-sm text-gray-900">Días entre seguimientos
                <input className={`${field} mt-1`} inputMode="numeric" value={definition.followUpAfterDays} onChange={(event) => setDefinition({ ...definition, followUpAfterDays: Number(event.target.value) })} />
              </label>
            </div>
            <AssessmentVideoField label="Video de introducción" kind="demo" videoKey={definition.introVideoKey} onChange={(introVideoKey) => setDefinition({ ...definition, introVideoKey })} />
            <h2 className="text-lg font-semibold text-gray-900">Preguntas</h2>
            {definition.questions.map((question) => (
              <article key={question.id} className="space-y-2 border-t border-gray-200 pt-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-gray-900">
                    <input type="checkbox" className="bg-white text-gray-900" checked={question.active} onChange={(event) => patchQuestion(question.id, { active: event.target.checked })} />
                    Activa
                  </label>
                  <label className="text-sm text-gray-900">Orden
                    <input className={`${field} ml-2 w-20`} inputMode="numeric" value={question.order} onChange={(event) => patchQuestion(question.id, { order: Number(event.target.value) })} />
                  </label>
                  <span className="text-xs text-gray-600">{question.group}</span>
                </div>
                <textarea className={field} rows={2} value={question.prompt} onChange={(event) => patchQuestion(question.id, { prompt: event.target.value })} />
                {question.group === 'perception' ? (
                  <input
                    className={field}
                    value={question.shortLabel || ''}
                    placeholder="Nombre corto para progreso"
                    onChange={(event) => patchQuestion(question.id, { shortLabel: event.target.value })}
                  />
                ) : null}
              </article>
            ))}
            {definition.tests.map((test) => (
              <article key={test.id} className="space-y-3 border-t border-gray-200 pt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-gray-900">
                    <input type="checkbox" className="bg-white text-gray-900" checked={test.active} onChange={(event) => patchTest(test.id, { active: event.target.checked })} />
                    Activa
                  </label>
                  <label className="text-sm text-gray-900">Orden
                    <input className={`${field} ml-2 w-20`} inputMode="numeric" value={test.order} onChange={(event) => patchTest(test.id, { order: Number(event.target.value) })} />
                  </label>
                </div>
                <input className={field} value={test.name} onChange={(event) => patchTest(test.id, { name: event.target.value })} />
                <textarea className={field} rows={3} value={test.instruction} onChange={(event) => patchTest(test.id, { instruction: event.target.value })} />
                <p className="text-xs text-gray-600">Tipo: {test.resultType}</p>
                {test.options.map((option, index) => (
                  <div key={option.value} className="grid gap-2 sm:grid-cols-2">
                    <input className={field} value={option.label} placeholder="Texto de la prueba" onChange={(event) => {
                      const options = test.options.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item);
                      patchTest(test.id, { options });
                    }} />
                    <input className={field} value={option.shortLabel || ''} placeholder="Nombre corto para comparar" onChange={(event) => {
                      const options = test.options.map((item, itemIndex) => itemIndex === index ? { ...item, shortLabel: event.target.value } : item);
                      patchTest(test.id, { options });
                    }} />
                  </div>
                ))}
                <div className="grid gap-3 sm:grid-cols-2">
                  <AssessmentVideoField label={test.id === 'cadera' ? 'Video completo · interna' : 'Video completo'} kind="demo" videoKey={test.demoVideoKey || ''} onChange={(demoVideoKey) => patchTest(test.id, { demoVideoKey })} />
                  <AssessmentVideoField label={test.id === 'cadera' ? 'Preview · interna' : 'Preview'} kind="preview" videoKey={test.previewVideoKey || ''} onChange={(previewVideoKey) => patchTest(test.id, { previewVideoKey })} />
                  {test.id === 'cadera' ? (
                    <>
                      <AssessmentVideoField label="Video completo · externa" kind="demo" videoKey={test.demoVideoKeyAlt || ''} onChange={(demoVideoKeyAlt) => patchTest(test.id, { demoVideoKeyAlt })} />
                      <AssessmentVideoField label="Preview · externa" kind="preview" videoKey={test.previewVideoKeyAlt || ''} onChange={(previewVideoKeyAlt) => patchTest(test.id, { previewVideoKeyAlt })} />
                    </>
                  ) : null}
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-900">
                  <input
                    type="checkbox"
                    className="bg-white text-gray-900"
                    checked={test.photoEnabled === true}
                    onChange={(event) => patchTest(test.id, { photoEnabled: event.target.checked })}
                  />
                  Foto habilitada
                </label>
                {test.block === 'fuerza' ? null : (
                  <AssessmentExampleEditor
                    test={test}
                    productId={resolvedProductId}
                    onSaved={(next) => {
                      if (next && typeof next === 'object') setDefinition(next as Definition);
                      setNotice('Imagen de ejemplo actualizada.');
                    }}
                    onError={setError}
                  />
                )}
                {(test.angles || []).length || test.photoEnabled ? (
                  <div className="space-y-2 rounded-xl border border-gray-200 p-3">
                    <p className="text-sm font-medium text-gray-900">Ángulos para medición manual</p>
                    {(test.angles || []).map((angle, angleIndex) => (
                      <div key={`${test.id}-${angle.id}-${angleIndex}`} className="grid gap-2 sm:grid-cols-2">
                        <input
                          className={field}
                          value={angle.name}
                          placeholder="Nombre del ángulo"
                          onChange={(event) => {
                            const angles = (test.angles || []).map((item, index) => (
                              index === angleIndex ? { ...item, name: event.target.value } : item
                            ));
                            patchTest(test.id, { angles });
                          }}
                        />
                        <input
                          className={field}
                          value={(angle.points || []).join('-')}
                          placeholder="puntos: hombro-cadera-rodilla"
                          onChange={(event) => {
                            const points = event.target.value.split(/[-,\s]+/).map((item) => item.trim()).filter(Boolean);
                            const angles = (test.angles || []).map((item, index) => (
                              index === angleIndex ? { ...item, points } : item
                            ));
                            patchTest(test.id, { angles });
                          }}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      className="text-sm text-gray-900 underline"
                      onClick={() => patchTest(test.id, {
                        angles: [
                          ...(test.angles || []),
                          { id: `angulo-${(test.angles || []).length + 1}`, name: '', points: [], unit: 'degrees' },
                        ],
                      })}
                    >
                      Agregar ángulo
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
            <button type="button" onClick={save} className="rounded-full bg-gray-900 px-4 py-2 text-sm text-white">Guardar</button>
          </section>
        ) : null}
        <section className="rounded-2xl bg-white p-4">
          <h2 className="text-lg font-semibold text-gray-900">Alumnos que ya están adentro</h2>
          <p className="mt-2 text-sm text-gray-800">Le llega a {pendingInitial} alumnos con acceso activo, sin la semana 0 hecha y sin este mail. También se les activa el aviso, una sola vez. El recordatorio de 7 días cuenta desde este envío.</p>
          <button type="button" className="mt-3 rounded-full bg-gray-900 px-4 py-2 text-sm text-white" onClick={() => {
            if (window.confirm(`Se le va a mandar la evaluación inicial a ${pendingInitial} alumnos. ¿Confirmás?`)) {
              action({ action: 'send-initial' }, 'Mails de la evaluación inicial enviados.');
            }
          }}>Enviar evaluación inicial a alumnos actuales</button>
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Resultados</h2>
            <a className="text-sm text-gray-900 underline" href={`/api/admin/physical-assessment?productId=${encodeURIComponent(resolvedProductId)}&format=csv`}>Exportar CSV</a>
          </div>
          {rows.map((row) => (
            <article key={row.userId} className="rounded-2xl bg-white p-4">
              <button type="button" className="w-full text-left" onClick={() => setOpenId(openId === row.userId ? '' : row.userId)}>
                <span className="block font-medium text-gray-900">{row.name || row.email}</span>
                <span className="text-sm text-gray-600">{row.email} · {row.status}</span>
              </button>
              {openId === row.userId ? (
                <div className="mt-3 space-y-3 text-sm text-gray-900">
                  {row.progress.tests.map((test) => (
                    <div key={test.name} className="space-y-2">
                      <p>{test.name}: {test.points.map((point) => `${point.label} ${point.text || point.number || '—'}`).join(' · ')}</p>
                      {test.points.map((point) => {
                        const testDef = definition?.tests.find((item) => item.id === (test as { id?: string }).id) || definition?.tests.find((item) => item.name === test.name);
                        if (!point.assessmentId || !testDef?.id) return null;
                        if (!testDef?.photoEnabled) return null;
                        const videos = [
                          point.videoKey ? { key: point.videoKey, label: `${point.label} · video del alumno` } : null,
                          testDef.demoVideoKey ? { key: testDef.demoVideoKey, label: `${testDef.name} · video completo` } : null,
                          testDef.previewVideoKey ? { key: testDef.previewVideoKey, label: `${testDef.name} · preview` } : null,
                          testDef.demoVideoKeyAlt ? { key: testDef.demoVideoKeyAlt, label: `${testDef.name} · video completo 2` } : null,
                          testDef.previewVideoKeyAlt ? { key: testDef.previewVideoKeyAlt, label: `${testDef.name} · preview 2` } : null,
                        ].filter(Boolean) as { key: string; label: string }[];
                        const angleDef = angleForPhoto(testDef.id, '');
                        return (
                          <AssessmentComparisonEditor
                            key={`${test.name}-${point.assessmentId}-comparison`}
                            title={`Comparación real · ${point.label}`}
                            hint="Estas imágenes quedan ligadas a la evaluación del alumno. No reemplazan ni pisan la foto o el video que envió."
                            productId={resolvedProductId}
                            scope="comparison"
                            assessmentId={point.assessmentId}
                            testId={testDef.id}
                            videos={videos}
                            beforeKey={point.comparisonBeforeKey}
                            afterKey={point.comparisonAfterKey}
                            beforeLandmarks={point.comparisonBeforeLandmarks}
                            afterLandmarks={point.comparisonAfterLandmarks}
                            beforeAngles={point.comparisonBeforeAngles}
                            afterAngles={point.comparisonAfterAngles}
                            angleDef={angleDef}
                            onChanged={async () => {
                              setNotice('Comparación actualizada.');
                              await load();
                            }}
                            onError={setError}
                          />
                        );
                      })}
                      {test.points.filter((point) => point.videoKey || ['flexiones', 'barra', 'silla', 'saltos', 'secuencia'].includes((test as { id?: string }).id || '')).map((point) => (
                        <div key={`${test.name}-${point.label}-video`} className="rounded-xl border border-gray-200 p-2">
                          <p className="text-xs font-medium text-gray-900">{point.label} · {point.text || 'Sin resultado declarado'}</p>
                          {point.completedAt ? <p className="text-xs text-gray-600">{new Date(point.completedAt).toLocaleString('es-AR')}</p> : null}
                          {!point.videoKey ? <p className="mt-1 text-xs text-gray-600">Sin video de evidencia.</p> : null}
                          {point.videoKey && videoUrls[point.videoKey] ? (
                            <AssessmentEvidencePlayer src={videoUrls[point.videoKey]} className="mt-2 max-h-56 w-full rounded-lg bg-black" />
                          ) : point.videoKey ? (
                            <p className="mt-1 text-xs text-gray-600">Cargando preview del video…</p>
                          ) : null}
                        </div>
                      ))}
                      {test.points.filter((point) => point.photoKey || (point.photos || []).some((photo) => photo.key)).map((point) => {
                        const keys = [
                          point.photoKey,
                          ...(point.photos || []).map((photo) => photo.key),
                        ].filter(Boolean) as string[];
                        const uniqueKeys = [...new Set(keys)];
                        const testDef = definition?.tests.find((item) => item.id === (test as { id?: string }).id) || definition?.tests.find((item) => item.name === test.name);
                        return uniqueKeys.map((key) => {
                        const slot = (point.photos || []).find((photo) => photo.key === key)?.slot || '';
                        const angleDef = testDef?.id ? angleForPhoto(testDef.id, slot) : null;
                        return (
                        <div key={`${test.name}-${key}`} className="rounded-xl border border-gray-200 p-2">
                          <p className="text-xs text-gray-600">{point.label} · foto</p>
                          {photoUrls[key] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={photoUrls[key]} alt="" className="mt-2 max-h-48 rounded-lg object-contain" />
                          ) : (
                            <button type="button" className="mt-1 text-xs underline" onClick={() => loadPhoto(key)}>
                              Ver foto
                            </button>
                          )}
                          {photoUrls[key] && testDef?.id && angleDef ? (
                            <div className="mt-2">
                              <AssessmentGoniometer
                                imageUrl={photoUrls[key]}
                                testId={testDef.id}
                                angleDef={angleDef}
                                bodySide={point.photoMeta?.bodySide || ''}
                                saved={point.angles || null}
                                savedLandmarks={point.landmarks || null}
                                onSave={async ({ angles, landmarks, angleSource, imageWidth, imageHeight, angleId }) => {
                                  const res = await fetch('/api/admin/physical-assessment', {
                                    method: 'POST',
                                    credentials: 'include',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      productId: resolvedProductId,
                                      action: 'save-angles',
                                      assessmentId: point.assessmentId,
                                      testId: testDef.id,
                                      angleId,
                                      angles,
                                      landmarks,
                                      angleSource,
                                      imageWidth,
                                      imageHeight,
                                    }),
                                  });
                                  const json = await res.json().catch(() => ({}));
                                  if (!res.ok) {
                                    setError(json.error || 'No se pudieron guardar las mediciones');
                                    return;
                                  }
                                  setNotice('Medición guardada.');
                                  await load();
                                }}
                              />
                            </div>
                          ) : photoUrls[key] && (testDef?.angles || []).length ? (
                            <p className="mt-2 text-xs text-gray-600">
                              Esta prueba todavía no tiene una medición angular validada a partir de la foto.
                            </p>
                          ) : null}
                          {point.angles ? (
                            <p className="mt-1 text-xs text-gray-700">
                              {Object.entries(point.angles).map(([id, value]) => `${id}: ${value}°`).join(' · ')}
                            </p>
                          ) : null}
                        </div>
                        );
                        });
                      })}
                    </div>
                  ))}
                  {row.progress.perception.map((item) => (
                    <p key={item.label}>{item.label}: {item.points.map((point) => `${point.label} ${point.number ?? '—'}`).join(' · ')}</p>
                  ))}
                  {row.attempts.map((attempt) => (
                    <div key={attempt.id || attempt.label} className="space-y-2">
                      <p className="font-medium">{attempt.label}</p>
                      <p className="text-sm text-gray-700">
                        Alumno: {attempt.status === 'completed' ? 'completada' : 'en curso'}
                        {attempt.status === 'completed' ? ` · Revisión: ${reviewLabel(reviewStatusOf(attempt))}` : ''}
                      </p>
                      {(attempt.answers || []).map((answer) => <p key={answer.promptSnapshot}>{answer.promptSnapshot}: {answer.value}</p>)}
                      {attempt.status === 'completed' && attempt.id ? (
                        <button
                          type="button"
                          className="rounded-full bg-gray-900 px-3 py-2 text-sm text-white"
                          onClick={() => action({ action: 'mark-reviewed', assessmentId: attempt.id }, 'Evaluación marcada como revisada.')}
                        >
                          Marcar como revisada
                        </button>
                      ) : null}
                    </div>
                  ))}
                  <div>
                    <p className="font-medium">Habilitaciones</p>
                    {(row.windows || []).filter((window) => window.manual).length ? (
                      (row.windows || [])
                        .filter((window) => window.manual)
                        .map((window) => (
                          <p key={`${window.moment}-${window.sequence}`}>
                            {window.label} · habilitada manualmente
                            {window.opensAt ? ` el ${new Date(window.opensAt).toLocaleString('es-AR')}` : ''}
                          </p>
                        ))
                    ) : (
                      <p>Ninguna evaluación se abrió a mano.</p>
                    )}
                  </div>
                  <div>
                    <p className="font-medium">Mails</p>
                    {row.mails.length ? row.mails.map((mail) => (
                      <p key={`${mail.kind}-${mail.sentAt}`}>{MAIL_LABEL[mail.kind] || mail.kind} · {mail.email} · {mail.sentAt ? new Date(mail.sentAt).toLocaleString('es-AR') : ''}</p>
                    )) : <p>Todavía no se le mandó ninguno.</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="rounded-full border border-gray-900 px-3 py-2" onClick={() => action({ action: 'open-next', userId: row.userId }, 'Evaluación habilitada.')}>Habilitar la próxima</button>
                    <input className={`${field} w-24`} inputMode="numeric" placeholder="Días" value={days[row.userId] || ''} onChange={(event) => setDays((current) => ({ ...current, [row.userId]: event.target.value }))} />
                    <button type="button" className="rounded-full border border-gray-900 px-3 py-2" onClick={() => action({ action: 'shift-clock', userId: row.userId, days: Number(days[row.userId] || 0) }, 'Fechas adelantadas.')}>Adelantar fechas</button>
                    <button type="button" className="rounded-full border border-gray-900 px-3 py-2" onClick={() => action({ action: 'run-mail', userId: row.userId }, 'Recordatorios procesados.')}>Procesar mails ahora</button>
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </section>
      </div>
    </AdmimDashboardLayout>
  );
}
