'use client';

import { useEffect, useState } from 'react';
import AdmimDashboardLayout from '../../AdmimDashboardLayout';
import AssessmentVideoField from './AssessmentVideoField';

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
  photoEnabled?: boolean;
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
    completedAt?: string;
    context?: { trainsNow?: string; goal?: string; discomfort?: string };
    reflection?: string;
    answers?: { promptSnapshot: string; value: string }[];
    results?: { testId: string; photoKey?: string; photoMeta?: { bodySide?: string } }[];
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
      points: { label: string; text?: string; number: number | null; photoKey?: string; completedAt?: string | null }[];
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

export default function PhysicalAssessmentAdmin({ productId }: { productId: string }) {
  const [definition, setDefinition] = useState<Definition | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [pendingInitial, setPendingInitial] = useState(0);
  const [videoSlots, setVideoSlots] = useState<{ lugar: string; key: string; estado: string }[]>([]);
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState('');
  const [days, setDays] = useState<Record<string, string>>({});
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  async function load() {
    const res = await fetch(`/api/admin/physical-assessment?productId=${encodeURIComponent(productId)}`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir');
    setDefinition(json.definition);
    setRows(json.rows || []);
    setPendingInitial(json.pendingInitial || 0);
    setVideoSlots(json.videoSlots || []);
    setSlug(json.product?.slug || '');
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

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, [productId]);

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
      body: JSON.stringify({ productId, ...definition }),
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
      body: JSON.stringify({ productId, ...body }),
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
                  <AssessmentVideoField label="Video completo" kind="demo" videoKey={test.demoVideoKey || ''} onChange={(demoVideoKey) => patchTest(test.id, { demoVideoKey })} />
                  <AssessmentVideoField label="Preview" kind="preview" videoKey={test.previewVideoKey || ''} onChange={(previewVideoKey) => patchTest(test.id, { previewVideoKey })} />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-900">
                  <input
                    type="checkbox"
                    className="bg-white text-gray-900"
                    checked={test.photoEnabled === true}
                    onChange={(event) => patchTest(test.id, { photoEnabled: event.target.checked })}
                  />
                  Foto de costado opcional
                </label>
                {(test.angles || []).length || test.photoEnabled ? (
                  <div className="space-y-2 rounded-xl border border-gray-200 p-3">
                    <p className="text-sm font-medium text-gray-900">Ángulos (Parte B, todavía no se calculan)</p>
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
            <a className="text-sm text-gray-900 underline" href={`/api/admin/physical-assessment?productId=${encodeURIComponent(productId)}&format=csv`}>Exportar CSV</a>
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
                      <p>{test.name}: {test.resultType === 'level' ? test.points.map((point) => point.text).filter(Boolean).join(' → ') : test.points.map((point) => `${point.label} ${point.number ?? '—'}`).join(' · ')}</p>
                      {test.points.filter((point) => point.photoKey).map((point) => (
                        <div key={`${test.name}-${point.photoKey}`} className="rounded-xl border border-gray-200 p-2">
                          <p className="text-xs text-gray-600">{point.label} · foto</p>
                          {photoUrls[point.photoKey || ''] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={photoUrls[point.photoKey || '']} alt="" className="mt-2 max-h-48 rounded-lg object-contain" />
                          ) : (
                            <button type="button" className="mt-1 text-xs underline" onClick={() => point.photoKey && loadPhoto(point.photoKey)}>
                              Ver foto
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                  {row.progress.perception.map((item) => (
                    <p key={item.label}>{item.label}: {item.points.map((point) => `${point.label} ${point.number ?? '—'}`).join(' · ')}</p>
                  ))}
                  {row.attempts.map((attempt) => (
                    <div key={attempt.label}>
                      <p className="font-medium">{attempt.label}</p>
                      {(attempt.answers || []).map((answer) => <p key={answer.promptSnapshot}>{answer.promptSnapshot}: {answer.value}</p>)}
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
