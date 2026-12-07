'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import { cursoContenidoPath } from '../../../lib/cursoPaths';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import AssessmentNotice from './AssessmentNotice';
import AssessmentPhotoThumb from './AssessmentPhotoThumb';
import CursoAppShell from './CursoAppShell';

type Point = {
  label: string;
  text?: string;
  number: number | null;
  assessmentId?: string;
  completedAt?: string | null;
  photoKey?: string;
  photoMeta?: { bodySide?: string; orientation?: string } | null;
};
type ActivityStats = {
  practiceMinutesTotal: number;
  practiceMinutesThisWeek: number;
  activeDaysThisWeek: number;
  weeklyGoalDays: number;
  activeWeeksTotal: number;
  classesCompleted: number;
  livesAttended: number;
  processWeek: number;
  moduleProgress: Record<string, number>;
  practiceDaysByProcessWeek: Record<string, string[]>;
};

type Payload = {
  enabled: boolean;
  notice: { href: string; title: string; detail: string; moment: string; sequence: number } | null;
  current: { label: string; href: string } | null;
  timeline: { id: string; label: string; completedAt: string | null; context?: { trainsNow?: string; goal?: string; discomfort?: string }; reflection?: string; answers?: { questionId: string; promptSnapshot: string; value: string }[] }[];
  tests: { id: string; name: string; resultType: string; photoEnabled?: boolean; points: Point[] }[];
  perception: { id: string; label: string; points: Point[] }[];
  comparison: { testId: string; name: string; before: string; after: string; change: string }[];
  perceptionComparison: { key: string; label: string; change: string }[];
  options: { id: string; label: string }[];
  selected: { from: string; to: string };
  activityStats?: ActivityStats | null;
  quests?: {
    active: Array<{
      id: string;
      title: string;
      description?: string;
      progress: number;
      target: number;
      completionMessage?: string;
    }>;
    completed: Array<{
      id: string;
      title: string;
      completedAt: string | null;
      completionMessage?: string;
    }>;
  } | null;
};

const MODULE_LABELS: Record<string, string> = {
  percibir: 'Percibir',
  ordenar: 'Ordenar',
  construir: 'Construir',
};

function Bars({ points }: { points: Point[] }) {
  const numbers = points.map((point) => point.number).filter((value): value is number => value != null);
  const max = Math.max(1, ...numbers);
  if (!numbers.length) return null;
  return (
    <div className="mt-3 flex items-end gap-2">
      {points.map((point) => (
        <div key={point.label} className="flex flex-1 flex-col items-center gap-1">
          <div className="flex h-24 w-full items-end rounded-lg bg-palette-stone/10">
            <div className="w-full rounded-lg bg-palette-ink/80" style={{ height: `${point.number == null ? 0 : Math.max(8, (point.number / max) * 100)}%` }} />
          </div>
          <span className="text-center text-[11px] text-gray-800">{point.number ?? '—'}</span>
          <span className="text-center text-[11px] text-palette-stone">{point.label}</span>
        </div>
      ))}
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PhysicalAssessmentProgress({ slug }: { slug: string }) {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busyKey, setBusyKey] = useState('');

  async function load() {
    const query = from && to ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : '';
    const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/progreso${query}`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json();
    if (res.status === 401 && typeof window !== 'undefined') {
      saveRedirectUrl(window.location.pathname + window.location.search);
      router.push('/iniciar-sesion');
    }
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir');
    setData(json);
    if (!from && json.selected?.from) setFrom(json.selected.from);
    if (!to && json.selected?.to) setTo(json.selected.to);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, [slug, from, to, router]);

  async function deletePhoto(photoKey: string) {
    setBusyKey(photoKey);
    setError('');
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', key: photoKey }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo borrar');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo borrar');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug}>
      <div className="min-h-screen bg-palette-cream px-4 pb-16 pt-20 font-montserrat text-palette-ink">
        <div className="mx-auto w-full max-w-lg">
          <Link href={cursoContenidoPath(slug)} className="text-sm text-palette-stone underline">Volver al programa</Link>
          <h1 className="mt-4 text-2xl font-semibold">Mi progreso</h1>
          <p className="mt-2 text-sm text-palette-stone">Los cambios se muestran sin un juicio. Si algo no subió, queda registrado igual.</p>
          {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
          {!data ? <p className="mt-6 text-sm">Cargando…</p> : null}

          {data?.activityStats ? (
            <section className="mt-6 space-y-4">
              <div>
                <h2 className="text-lg font-semibold">Constancia</h2>
                <p className="mt-1 text-sm text-palette-stone">
                  Semanas del proceso con días practicados. Sin marcar en rojo los días sin
                  práctica.
                </p>
              </div>
              <div className="space-y-2 rounded-2xl bg-white p-4">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((week) => {
                  const days =
                    data.activityStats?.practiceDaysByProcessWeek?.[String(week)] || [];
                  const current = data.activityStats?.processWeek === week;
                  return (
                    <div key={week} className="flex items-center gap-3">
                      <span
                        className={`w-16 shrink-0 text-[12px] ${
                          current ? 'font-semibold text-palette-ink' : 'text-palette-stone'
                        }`}
                      >
                        Sem. {week}
                      </span>
                      <div className="flex flex-1 flex-wrap gap-1">
                        {days.length === 0 ? (
                          <span className="h-2 w-2 rounded-full bg-palette-stone/15" />
                        ) : (
                          days.map((dk) => (
                            <span
                              key={dk}
                              className="h-2.5 w-2.5 rounded-full bg-palette-sage"
                              title={dk}
                            />
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: 'Minutos de práctica',
                    value: data.activityStats.practiceMinutesTotal,
                  },
                  {
                    label: 'Clases hechas',
                    value: data.activityStats.classesCompleted,
                  },
                  {
                    label: 'Encuentros en vivo',
                    value: data.activityStats.livesAttended,
                  },
                  {
                    label: 'Semanas activas',
                    value: data.activityStats.activeWeeksTotal,
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl bg-white p-4">
                    <p className="text-[12px] text-palette-stone">{item.label}</p>
                    <p className="mt-1 text-2xl font-semibold text-palette-ink">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-white p-4">
                <h3 className="text-sm font-semibold">Módulos</h3>
                <ul className="mt-3 space-y-3">
                  {(['percibir', 'ordenar', 'construir'] as const).map((key) => {
                    const pct = Number(data.activityStats?.moduleProgress?.[key]) || 0;
                    return (
                      <li key={key}>
                        <div className="flex items-center justify-between text-[13px]">
                          <span>{MODULE_LABELS[key]}</span>
                          <span className="text-palette-stone">{pct}%</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-palette-stone/15">
                          <div
                            className="h-full rounded-full bg-palette-sage"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {data.quests ? (
                <div className="space-y-4 pt-2">
                  <h2 className="text-lg font-semibold">Desafíos</h2>
                  {(data.quests.active || []).length === 0 ? (
                    <p className="text-sm text-palette-stone">No hay desafíos activos ahora.</p>
                  ) : (
                    <ul className="space-y-3">
                      {data.quests.active.map((q) => (
                        <li key={q.id} className="rounded-2xl bg-white p-4">
                          <p className="font-semibold">{q.title}</p>
                          {q.description ? (
                            <p className="mt-1 text-sm text-palette-stone">{q.description}</p>
                          ) : null}
                          {q.target > 1 ? (
                            <p className="mt-2 text-[13px] text-palette-ink">
                              {q.progress} de {q.target}
                            </p>
                          ) : null}
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-palette-stone/15">
                            <div
                              className="h-full rounded-full bg-palette-sage"
                              style={{
                                width: `${Math.min(
                                  100,
                                  q.target > 0 ? (q.progress / q.target) * 100 : 0
                                )}%`,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(data.quests.completed || []).length > 0 ? (
                    <div>
                      <h3 className="text-sm font-semibold text-palette-stone">Logrados</h3>
                      <ul className="mt-2 space-y-2">
                        {data.quests.completed.map((q) => (
                          <li key={q.id} className="rounded-2xl bg-white/80 p-3 text-sm">
                            <p className="font-medium">{q.title}</p>
                            {q.completedAt ? (
                              <p className="text-[12px] text-palette-stone">
                                {formatDate(q.completedAt)}
                              </p>
                            ) : null}
                            {q.completionMessage ? (
                              <p className="mt-1 text-palette-ink/80">{q.completionMessage}</p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <h2 className="pt-2 text-lg font-semibold">Evaluación</h2>
            </section>
          ) : null}

          {data?.current ? (
            <Link href={data.current.href} className="mt-5 block rounded-2xl bg-white p-4">
              <span className="text-xs uppercase tracking-wide text-palette-stone">Pendiente</span>
              <span className="mt-1 block font-semibold">{data.current.label}</span>
            </Link>
          ) : null}
          {data?.timeline?.length ? (
            <ol className="mt-6 space-y-3">
              {data.timeline.map((item) => (
                <li key={item.id} className="rounded-2xl bg-white p-4">
                  <p className="font-semibold">{item.label}</p>
                  <p className="text-sm text-palette-stone">{item.completedAt ? formatDate(item.completedAt) : ''}</p>
                  {(item.answers || []).filter((answer) => answer.value).map((answer) => (
                    <p key={answer.questionId} className="mt-2 text-sm text-gray-900">{answer.promptSnapshot}: {answer.value}</p>
                  ))}
                  {!item.answers?.length && item.context?.trainsNow ? <p className="mt-2 text-sm text-gray-900">{item.context.trainsNow}</p> : null}
                  {!item.answers?.length && item.context?.goal ? <p className="mt-2 text-sm text-gray-900">{item.context.goal}</p> : null}
                  {!item.answers?.length && item.context?.discomfort ? <p className="mt-2 text-sm text-gray-900">{item.context.discomfort}</p> : null}
                  {item.reflection ? <p className="mt-2 text-sm text-gray-900">{item.reflection}</p> : null}
                </li>
              ))}
            </ol>
          ) : data ? <p className="mt-6 text-sm">Cuando completes una evaluación, el recorrido queda guardado acá.</p> : null}
          {data?.tests?.map((test) => {
            const photoPoints = test.points.filter((point) => point.photoKey);
            return (
              <article key={test.id} className="mt-4 rounded-2xl bg-white p-4">
                <h2 className="font-semibold">{test.name}</h2>
                {test.resultType === 'level' ? (
                  <p className="mt-2 text-sm text-gray-900">{test.points.map((point) => point.text).filter(Boolean).join(' → ') || 'Sin datos'}</p>
                ) : (
                  <Bars points={test.points} />
                )}
                {test.photoEnabled && photoPoints.length ? (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {photoPoints.map((point) => (
                      <div key={`${point.label}-${point.photoKey}`} className="overflow-hidden rounded-2xl border border-palette-stone/15 bg-palette-ink">
                        <AssessmentPhotoThumb slug={slug} photoKey={point.photoKey || ''} />
                        <div className="bg-white px-3 py-2">
                          <p className="text-[12px] font-medium text-palette-ink">{point.label}</p>
                          <p className="text-[11px] text-palette-stone">{formatDate(point.completedAt)}</p>
                          <button
                            type="button"
                            disabled={busyKey === point.photoKey}
                            className="mt-1 text-[11px] text-red-700 underline disabled:opacity-50"
                            onClick={() => point.photoKey && deletePhoto(point.photoKey)}
                          >
                            {busyKey === point.photoKey ? 'Borrando…' : 'Borrar foto'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
          {data?.perception?.map((item) => (
            <article key={item.id} className="mt-4 rounded-2xl bg-white p-4">
              <h2 className="text-sm font-semibold">{item.label}</h2>
              <Bars points={item.points} />
            </article>
          ))}
          {data && data.options.length > 1 ? (
            <section className="mt-6 space-y-3">
              <h2 className="text-lg font-semibold">Comparar</h2>
              <div className="grid grid-cols-2 gap-2">
                <select className="rounded-xl border border-palette-stone/40 bg-white px-3 py-3 text-sm text-gray-900" value={from} onChange={(event) => setFrom(event.target.value)}>
                  {data.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
                <select className="rounded-xl border border-palette-stone/40 bg-white px-3 py-3 text-sm text-gray-900" value={to} onChange={(event) => setTo(event.target.value)}>
                  {data.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </div>
              {data.comparison.map((item) => (
                <article key={item.testId} className="rounded-2xl bg-white p-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-sm text-gray-800">{item.change}</p>
                </article>
              ))}
              {data.perceptionComparison.map((item) => (
                <article key={item.key} className="rounded-2xl bg-white p-4">
                  <p className="text-sm">{item.label}</p>
                  <p className="mt-1 text-sm text-gray-800">{item.change}</p>
                </article>
              ))}
            </section>
          ) : null}
        </div>
        <AssessmentNotice slug={slug} notice={data?.notice || null} />
        <Footer />
      </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
