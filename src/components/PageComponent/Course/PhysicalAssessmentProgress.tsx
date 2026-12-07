'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { cursoContenidoPath } from '../../../lib/cursoPaths';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import AssessmentNotice from './AssessmentNotice';
import AssessmentPhotoThumb from './AssessmentPhotoThumb';
import CursoAppShell from './CursoAppShell';
import {
  hubBlockTitle,
  hubBodyMuted,
  hubEyebrow,
  hubMeta,
  hubPrimaryCta,
  hubSectionTitle,
  hubSecondaryCta,
} from './courseHubTypography';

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
  practiceMinutesByDayKey?: Record<string, number>;
};

type Payload = {
  enabled: boolean;
  notice: { href: string; title: string; detail: string; moment: string; sequence: number } | null;
  current: { label: string; href: string } | null;
  timeline: {
    id: string;
    label: string;
    completedAt: string | null;
    context?: { trainsNow?: string; goal?: string; discomfort?: string };
    reflection?: string;
    answers?: { questionId: string; promptSnapshot: string; value: string }[];
  }[];
  tests: {
    id: string;
    name: string;
    resultType: string;
    photoEnabled?: boolean;
    points: Point[];
  }[];
  perception: { id: string; label: string; points: Point[] }[];
  comparison: {
    testId: string;
    name: string;
    before: string;
    after: string;
    change: string;
  }[];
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

const WEEKDAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const cardClass =
  'rounded-[1.5rem] border border-white/[0.08] bg-white/[0.04] px-5 py-6 md:px-7 md:py-7';

function weekdayMon0(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Dom
  return (utcDay + 6) % 7;
}

function oliveTone(minutes: number): string {
  if (minutes >= 30) return 'bg-palette-sage';
  if (minutes >= 12) return 'bg-palette-sage/70';
  return 'bg-palette-sage/45';
}

function countPracticeDays(byWeek: Record<string, string[]> | undefined): number {
  if (!byWeek) return 0;
  const all = new Set<string>();
  for (const days of Object.values(byWeek)) {
    for (const dk of days || []) all.add(dk);
  }
  return all.size;
}

function formatDate(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function Bars({ points }: { points: Point[] }) {
  const numbers = points
    .map((point) => point.number)
    .filter((value): value is number => value != null);
  const max = Math.max(1, ...numbers);
  if (!numbers.length) return null;
  return (
    <div className="mt-4 flex items-end gap-3">
      {points.map((point) => (
        <div key={point.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <div className="flex h-28 w-full items-end rounded-xl bg-white/[0.06]">
            <div
              className="w-full rounded-xl bg-palette-sage"
              style={{
                height: `${
                  point.number == null ? 0 : Math.max(10, (point.number / max) * 100)
                }%`,
              }}
            />
          </div>
          <span className="font-montserrat text-[14px] font-medium tabular-nums text-palette-cream">
            {point.number ?? '—'}
          </span>
          <span className={`${hubMeta} text-center`}>{point.label}</span>
        </div>
      ))}
    </div>
  );
}

function SectionCard({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`mt-8 md:mt-10 ${cardClass}`}>
      <p className={hubEyebrow}>{eyebrow}</p>
      <h2 className={`mt-2 ${hubSectionTitle}`}>{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Vistas de captura / revisión visual (no afectan datos reales salvo el overlay). */
function buildDemoStats(vista: string): ActivityStats | null {
  if (vista === 'vacia') {
    return {
      practiceMinutesTotal: 0,
      practiceMinutesThisWeek: 0,
      activeDaysThisWeek: 0,
      weeklyGoalDays: 3,
      activeWeeksTotal: 0,
      classesCompleted: 0,
      livesAttended: 0,
      processWeek: 1,
      moduleProgress: { percibir: 0, ordenar: 0, construir: 0 },
      practiceDaysByProcessWeek: {},
      practiceMinutesByDayKey: {},
    };
  }
  if (vista === 'semana3') {
    const days: Record<string, string[]> = {
      '1': ['2026-01-06', '2026-01-08', '2026-01-10'],
      '2': ['2026-01-13', '2026-01-15'],
      '3': ['2026-01-20', '2026-01-22'],
    };
    const minutes: Record<string, number> = {
      '2026-01-06': 25,
      '2026-01-08': 8,
      '2026-01-10': 40,
      '2026-01-13': 18,
      '2026-01-15': 12,
      '2026-01-20': 35,
      '2026-01-22': 20,
    };
    return {
      practiceMinutesTotal: 158,
      practiceMinutesThisWeek: 55,
      activeDaysThisWeek: 2,
      weeklyGoalDays: 3,
      activeWeeksTotal: 2,
      classesCompleted: 4,
      livesAttended: 1,
      processWeek: 3,
      moduleProgress: { percibir: 45, ordenar: 10, construir: 0 },
      practiceDaysByProcessWeek: days,
      practiceMinutesByDayKey: minutes,
    };
  }
  if (vista === 'semana12') {
    const days: Record<string, string[]> = {};
    const minutes: Record<string, number> = {};
    for (let w = 1; w <= 12; w += 1) {
      const list: string[] = [];
      for (let d = 0; d < 7; d += 1) {
        if ((w + d) % 3 === 0 || (w + d) % 5 === 0) {
          const day = 1 + (w - 1) * 7 + d;
          const month = day > 28 ? 2 : 1;
          const dom = day > 28 ? day - 28 : day;
          const dk = `2026-${String(month).padStart(2, '0')}-${String(dom).padStart(2, '0')}`;
          list.push(dk);
          minutes[dk] = 8 + ((w * 3 + d) % 35);
        }
      }
      days[String(w)] = list;
    }
    return {
      practiceMinutesTotal: 620,
      practiceMinutesThisWeek: 48,
      activeDaysThisWeek: 3,
      weeklyGoalDays: 3,
      activeWeeksTotal: 9,
      classesCompleted: 28,
      livesAttended: 6,
      processWeek: 12,
      moduleProgress: { percibir: 100, ordenar: 100, construir: 85 },
      practiceDaysByProcessWeek: days,
      practiceMinutesByDayKey: minutes,
    };
  }
  return null;
}

function ConstancyGrid({
  processWeek,
  byWeek,
  minutesByDay,
}: {
  processWeek: number;
  byWeek: Record<string, string[]>;
  minutesByDay: Record<string, number>;
}) {
  const current = Math.min(12, Math.max(1, processWeek || 1));

  const cells = useMemo(() => {
    const map = new Map<string, { minutes: number; dayKey: string }>();
    for (let w = 1; w <= 12; w += 1) {
      for (const dk of byWeek[String(w)] || []) {
        map.set(`${w}-${weekdayMon0(dk)}`, {
          minutes: minutesByDay[dk] || 1,
          dayKey: dk,
        });
      }
    }
    return map;
  }, [byWeek, minutesByDay]);

  return (
    <div className="overflow-x-auto pb-1">
      {/* Desktop: 12 columnas (semanas) × 7 filas (días) */}
      <div className="hidden min-w-[520px] md:block">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: '2rem repeat(12, minmax(0, 1fr))' }}
        >
          <span />
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={`h-${i}`}
              className="text-center font-montserrat text-[14px] font-medium text-palette-cream/55"
            >
              S{i + 1}
            </span>
          ))}
          {WEEKDAY_LABELS.map((label, dayIdx) => (
            <div key={`row-${dayIdx}`} className="contents">
              <span className="flex items-center font-montserrat text-[14px] font-medium text-palette-cream/55">
                {label}
              </span>
              {Array.from({ length: 12 }, (_, weekIdx) => {
                const week = weekIdx + 1;
                const hit = cells.get(`${week}-${dayIdx}`);
                const future = week > current;
                const isCurrent = week === current;
                let tone = 'bg-white/[0.08]';
                if (hit) tone = oliveTone(hit.minutes);
                else if (future) tone = 'bg-white/[0.04]';
                return (
                  <span
                    key={`${week}-${dayIdx}`}
                    title={hit?.dayKey}
                    className={`aspect-square w-full rounded-[4px] ${tone} ${
                      isCurrent ? 'ring-1 ring-palette-sage/70 ring-offset-1 ring-offset-palette-ink' : ''
                    } ${future && !hit ? 'opacity-40' : ''}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Móvil: 7 columnas (días) × 12 filas (semanas) */}
      <div className="md:hidden">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: '2.25rem repeat(7, minmax(0, 1fr))' }}
        >
          <span />
          {WEEKDAY_LABELS.map((label, i) => (
            <span
              key={`mh-${i}`}
              className="text-center font-montserrat text-[14px] font-medium text-palette-cream/55"
            >
              {label}
            </span>
          ))}
          {Array.from({ length: 12 }, (_, weekIdx) => {
            const week = weekIdx + 1;
            const future = week > current;
            const isCurrent = week === current;
            return (
              <div key={`mrow-${week}`} className="contents">
                <span className="flex items-center font-montserrat text-[14px] font-medium text-palette-cream/55">
                  S{week}
                </span>
                {Array.from({ length: 7 }, (_, dayIdx) => {
                  const hit = cells.get(`${week}-${dayIdx}`);
                  let tone = 'bg-white/[0.08]';
                  if (hit) tone = oliveTone(hit.minutes);
                  else if (future) tone = 'bg-white/[0.04]';
                  return (
                    <span
                      key={`m-${week}-${dayIdx}`}
                      className={`aspect-square w-full rounded-[4px] ${tone} ${
                        isCurrent
                          ? 'ring-1 ring-palette-sage/70 ring-offset-1 ring-offset-palette-ink'
                          : ''
                      } ${future && !hit ? 'opacity-40' : ''}`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function PhysicalAssessmentProgress({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const vista = (searchParams?.get('vista') || '').toLowerCase();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busyKey, setBusyKey] = useState('');

  async function load() {
    const query =
      from && to
        ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
        : '';
    const res = await fetch(
      `/api/curso/${encodeURIComponent(slug)}/progreso${query}`,
      { credentials: 'include', cache: 'no-store' }
    );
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
    if (vista === 'vacia' || vista === 'semana3' || vista === 'semana12') {
      setError('');
      return;
    }
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, [slug, from, to, router, vista]);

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

  const demoStats = buildDemoStats(vista);
  const stats = demoStats || data?.activityStats || null;
  const processWeek = Math.min(12, Math.max(1, stats?.processWeek || 1));
  const practiceDaysTotal = countPracticeDays(stats?.practiceDaysByProcessWeek);
  const hasActivity =
    practiceDaysTotal > 0 ||
    (stats?.classesCompleted || 0) > 0 ||
    (stats?.practiceMinutesTotal || 0) > 0;
  const practicaHref = cursoContenidoPath(slug);

  const demoEvaluation = vista === 'semana12';

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug} theme="dark">
        <div className="relative min-h-screen bg-palette-ink font-montserrat text-palette-cream">
          <main className="relative mx-auto w-full max-w-3xl px-5 pb-28 pt-24 md:px-8 md:pb-24 md:pt-28">
            <div>
              <h1 className="font-montserrat text-[clamp(2rem,5vw,2.75rem)] font-medium leading-[1.08] tracking-tight text-white">
                Tu progreso
              </h1>
              <p className={`mt-3 max-w-xl ${hubBodyMuted}`}>
                Lo que vas construyendo, semana a semana.
              </p>
            </div>

            {error ? (
              <p className="mt-6 text-[15px] text-red-300">{error}</p>
            ) : null}
            {!data && !demoStats ? (
              <div className="mt-10 h-40 animate-pulse rounded-[1.5rem] bg-white/5" />
            ) : null}

            {/* 1. Resumen */}
            {stats ? (
              <section className={`mt-8 md:mt-10 ${cardClass}`}>
                {!hasActivity ? (
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-montserrat text-[14px] text-palette-cream/55">
                        Semana {processWeek} de 12
                      </p>
                      <div className="mt-3 h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-palette-sage"
                          style={{ width: `${(processWeek / 12) * 100}%` }}
                        />
                      </div>
                    </div>
                    <Link href={practicaHref} className={hubPrimaryCta}>
                      Empezá tu primera clase
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-4">
                    <div className="col-span-2 sm:col-span-1">
                      <p className="font-montserrat text-[14px] text-palette-cream/55">
                        Semana
                      </p>
                      <p className="mt-1 font-montserrat text-[1.65rem] font-medium leading-none tracking-tight text-white">
                        {processWeek}
                        <span className="text-[1rem] font-normal text-palette-cream/50">
                          {' '}
                          de 12
                        </span>
                      </p>
                      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-palette-sage"
                          style={{ width: `${(processWeek / 12) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <p className="font-montserrat text-[14px] text-palette-cream/55">
                        Esta semana
                      </p>
                      <p className="mt-1 font-montserrat text-[1.65rem] font-medium leading-none tracking-tight text-white">
                        {stats.activeDaysThisWeek}
                        <span className="text-[1rem] font-normal text-palette-cream/50">
                          {' '}
                          de {stats.weeklyGoalDays}
                        </span>
                      </p>
                      <p className={`mt-2 ${hubMeta}`}>días</p>
                    </div>
                    <div>
                      <p className="font-montserrat text-[14px] text-palette-cream/55">
                        Práctica
                      </p>
                      <p className="mt-1 font-montserrat text-[1.65rem] font-medium leading-none tracking-tight text-white">
                        {practiceDaysTotal}
                      </p>
                      <p className={`mt-2 ${hubMeta}`}>días en total</p>
                    </div>
                    <div>
                      <p className="font-montserrat text-[14px] text-palette-cream/55">
                        Clases
                      </p>
                      <p className="mt-1 font-montserrat text-[1.65rem] font-medium leading-none tracking-tight text-white">
                        {stats.classesCompleted}
                      </p>
                      <p className={`mt-2 ${hubMeta}`}>hechas</p>
                    </div>
                  </div>
                )}
              </section>
            ) : null}

            {/* 2. Constancia */}
            {stats ? (
              <SectionCard eyebrow="Práctica" title="Constancia">
                {!hasActivity ? (
                  <div className="flex flex-col items-start gap-4">
                    <p className={hubBodyMuted}>
                      Tu calendario empieza con tu primera práctica
                    </p>
                    <Link href={practicaHref} className={hubPrimaryCta}>
                      Ir a practicar
                    </Link>
                  </div>
                ) : (
                  <>
                    <p className={`mb-5 ${hubBodyMuted}`}>
                      {stats.activeWeeksTotal}{' '}
                      {stats.activeWeeksTotal === 1
                        ? 'semana activa'
                        : 'semanas activas'}{' '}
                      · {practiceDaysTotal}{' '}
                      {practiceDaysTotal === 1 ? 'día' : 'días'}
                    </p>
                    <ConstancyGrid
                      processWeek={processWeek}
                      byWeek={stats.practiceDaysByProcessWeek || {}}
                      minutesByDay={stats.practiceMinutesByDayKey || {}}
                    />
                  </>
                )}
              </SectionCard>
            ) : null}

            {/* 3. Evaluación */}
            {(data || demoEvaluation) ? (
              <SectionCard eyebrow="Cuerpo" title="Evaluación">
                {data?.current ? (
                  <Link
                    href={data.current.href}
                    className="group mb-6 flex flex-col gap-1 rounded-[1.25rem] border border-palette-sage/35 bg-palette-sage/10 px-5 py-5 transition hover:bg-palette-sage/15"
                  >
                    <span className="font-montserrat text-[11px] font-medium uppercase tracking-[0.16em] text-palette-sage">
                      Pendiente
                    </span>
                    <span className="font-montserrat text-[18px] font-medium tracking-tight text-white">
                      {data.current.label}
                    </span>
                    <span className="mt-2 text-[13px] text-palette-sage transition group-hover:translate-x-0.5">
                      Continuar →
                    </span>
                  </Link>
                ) : null}

                {demoEvaluation && !data?.timeline?.length ? (
                  <div className="space-y-4">
                    <p className={hubBlockTitle}>Evaluación inicial → Semana 12</p>
                    <p className={hubBodyMuted}>
                      Más estabilidad al sostener. La percepción de esfuerzo bajó.
                    </p>
                  </div>
                ) : null}

                {data?.timeline?.length ? (
                  <ol className="space-y-6">
                    {data.timeline.map((item) => (
                      <li
                        key={item.id}
                        className="border-b border-white/10 pb-6 last:border-0 last:pb-0"
                      >
                        <p className={hubBlockTitle}>{item.label}</p>
                        {item.completedAt ? (
                          <p className={`mt-1 ${hubMeta}`}>{formatDate(item.completedAt)}</p>
                        ) : null}
                        {(item.answers || [])
                          .filter((answer) => answer.value)
                          .map((answer) => (
                            <p key={answer.questionId} className={`mt-3 ${hubBodyMuted}`}>
                              <span className="text-palette-cream">
                                {answer.promptSnapshot}:
                              </span>{' '}
                              {answer.value}
                            </p>
                          ))}
                        {!item.answers?.length && item.context?.trainsNow ? (
                          <p className={`mt-3 ${hubBodyMuted}`}>{item.context.trainsNow}</p>
                        ) : null}
                        {!item.answers?.length && item.context?.goal ? (
                          <p className={`mt-2 ${hubBodyMuted}`}>{item.context.goal}</p>
                        ) : null}
                        {!item.answers?.length && item.context?.discomfort ? (
                          <p className={`mt-2 ${hubBodyMuted}`}>{item.context.discomfort}</p>
                        ) : null}
                        {item.reflection ? (
                          <p className={`mt-3 ${hubBodyMuted}`}>{item.reflection}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                ) : !demoEvaluation ? (
                  <p className={hubBodyMuted}>
                    Cuando completes una evaluación, el recorrido queda guardado acá.
                  </p>
                ) : null}

                {data?.tests?.map((test) => {
                  const photoPoints = test.points.filter((point) => point.photoKey);
                  return (
                    <article
                      key={test.id}
                      className="mt-8 border-t border-white/10 pt-8 first:mt-6 first:border-0 first:pt-0"
                    >
                      <h3 className={hubBlockTitle}>{test.name}</h3>
                      {test.resultType === 'level' ? (
                        <p className={`mt-3 ${hubBodyMuted}`}>
                          {test.points
                            .map((point) => point.text)
                            .filter(Boolean)
                            .join(' → ') || 'Sin datos'}
                        </p>
                      ) : (
                        <Bars points={test.points} />
                      )}
                      {test.photoEnabled && photoPoints.length ? (
                        <div className="mt-5 grid grid-cols-2 gap-3">
                          {photoPoints.map((point) => (
                            <div
                              key={`${point.label}-${point.photoKey}`}
                              className="overflow-hidden rounded-2xl bg-black/40"
                            >
                              <AssessmentPhotoThumb
                                slug={slug}
                                photoKey={point.photoKey || ''}
                              />
                              <div className="bg-white/[0.06] px-3 py-2.5">
                                <p className="font-montserrat text-[14px] font-medium text-palette-cream">
                                  {point.label}
                                </p>
                                <p className={hubMeta}>{formatDate(point.completedAt)}</p>
                                <button
                                  type="button"
                                  disabled={busyKey === point.photoKey}
                                  className="mt-1.5 min-h-[44px] text-[13px] text-red-300 underline disabled:opacity-50"
                                  onClick={() =>
                                    point.photoKey && deletePhoto(point.photoKey)
                                  }
                                >
                                  {busyKey === point.photoKey
                                    ? 'Borrando…'
                                    : 'Borrar foto'}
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
                  <article
                    key={item.id}
                    className="mt-8 border-t border-white/10 pt-8"
                  >
                    <h3 className={hubBlockTitle}>{item.label}</h3>
                    <Bars points={item.points} />
                  </article>
                ))}

                {data && data.options.length > 1 ? (
                  <div className="mt-10 border-t border-white/10 pt-8">
                    <p className={hubEyebrow}>Comparar</p>
                    <h3 className={`mt-2 ${hubSectionTitle}`}>Entre momentos</h3>
                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-[14px] text-palette-cream/65">
                        Desde
                        <select
                          className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3 py-3 text-sm text-gray-900"
                          value={from}
                          onChange={(event) => setFrom(event.target.value)}
                        >
                          {data.options.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-[14px] text-palette-cream/65">
                        Hasta
                        <select
                          className="mt-1.5 w-full rounded-xl border border-white/20 bg-white px-3 py-3 text-sm text-gray-900"
                          value={to}
                          onChange={(event) => setTo(event.target.value)}
                        >
                          {data.options.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="mt-6 space-y-4">
                      {data.comparison.map((item) => (
                        <article key={item.testId}>
                          <p className={hubBlockTitle}>{item.name}</p>
                          <p className={`mt-1 ${hubBodyMuted}`}>{item.change}</p>
                        </article>
                      ))}
                      {data.perceptionComparison.map((item) => (
                        <article key={item.key}>
                          <p className={hubBlockTitle}>{item.label}</p>
                          <p className={`mt-1 ${hubBodyMuted}`}>{item.change}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                ) : null}
              </SectionCard>
            ) : null}

            {/* 4. Módulos */}
            {stats ? (
              <SectionCard eyebrow="Camino" title="Módulos">
                <ul className="space-y-5">
                  {(['percibir', 'ordenar', 'construir'] as const).map((key) => {
                    const pct = Number(stats.moduleProgress?.[key]) || 0;
                    return (
                      <li key={key}>
                        <div className="flex items-baseline justify-between gap-3">
                          <span className={hubBlockTitle}>{MODULE_LABELS[key]}</span>
                          <span className="font-montserrat text-[14px] tabular-nums text-palette-cream/55">
                            {pct}%
                          </span>
                        </div>
                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-palette-sage transition-[width] duration-500"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </SectionCard>
            ) : null}

            {/* 5. Desafíos */}
            {data?.quests || demoStats ? (
              <SectionCard eyebrow="Práctica con sentido" title="Desafíos">
                {(data?.quests?.active || []).length === 0 && !demoStats ? (
                  <p className={hubBodyMuted}>No hay desafíos activos ahora.</p>
                ) : null}
                {demoStats && vista === 'semana3' && !(data?.quests?.active || []).length ? (
                  <ul className="space-y-4">
                    <li className="border-b border-white/10 pb-5">
                      <p className={hubBlockTitle}>Tres días esta semana</p>
                      <p className={`mt-1.5 ${hubBodyMuted}`}>
                        Sumá práctica en tres días distintos.
                      </p>
                      <p className="mt-3 font-montserrat text-[14px] font-medium text-palette-cream">
                        2 de 3
                      </p>
                      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-palette-sage"
                          style={{ width: '66%' }}
                        />
                      </div>
                    </li>
                  </ul>
                ) : null}
                {(data?.quests?.active || []).length > 0 ? (
                  <ul className="space-y-4">
                    {data!.quests!.active.map((q) => (
                      <li
                        key={q.id}
                        className="border-b border-white/10 pb-5 last:border-0 last:pb-0"
                      >
                        <p className={hubBlockTitle}>{q.title}</p>
                        {q.description ? (
                          <p className={`mt-1.5 ${hubBodyMuted}`}>{q.description}</p>
                        ) : null}
                        {q.target > 1 ? (
                          <p className="mt-3 font-montserrat text-[14px] font-medium text-palette-cream">
                            {q.progress} de {q.target}
                          </p>
                        ) : null}
                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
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
                ) : null}

                {(data?.quests?.completed || []).length > 0 ? (
                  <div className="mt-10">
                    <p className={hubEyebrow}>Logrados</p>
                    <ul className="mt-4 space-y-4">
                      {data!.quests!.completed.map((q) => (
                        <li key={q.id}>
                          <p className={hubBlockTitle}>{q.title}</p>
                          {q.completedAt ? (
                            <p className={`mt-0.5 ${hubMeta}`}>
                              {formatDate(q.completedAt)}
                            </p>
                          ) : null}
                          {q.completionMessage ? (
                            <p className={`mt-2 ${hubBodyMuted}`}>{q.completionMessage}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="mt-10 flex flex-wrap gap-3">
                  <Link href={practicaHref} className={hubPrimaryCta}>
                    Ir a practicar
                  </Link>
                  <Link href={`/${slug}/inicio`} className={hubSecondaryCta}>
                    Volver al inicio
                  </Link>
                </div>
              </SectionCard>
            ) : null}
          </main>

          <AssessmentNotice slug={slug} notice={data?.notice || null} />
        </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
