'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { CURSO_APP_CONTENT_CLASS } from '../../../lib/cursoAppNav';
import { cursoContenidoPath } from '../../../lib/cursoPaths';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import AssessmentNotice from './AssessmentNotice';
import AssessmentPhotoThumb from './AssessmentPhotoThumb';
import CursoAppShell from './CursoAppShell';
import {
  hubBlockTitle,
  hubBody,
  hubBodyMuted,
  hubEyebrow,
  hubMeta,
  hubPrimaryCta,
  hubSectionTitle,
  hubSecondaryCta,
} from './courseHubTypography';
import {
  CursoAmbientGlow,
  HeatCell,
  Reveal,
} from './cursoAppViz';
import ProgressSummaryCards from './stats/ProgressSummaryCards';
import {
  progressConsistencyErrors,
  summarizePractice,
} from '../../../lib/activity/progressConsistency.mjs';

const compareSelectClass =
  'mt-1.5 w-full appearance-none rounded-xl border border-white/[0.12] bg-white/[0.05] bg-[length:12px] bg-[right_12px_center] bg-no-repeat px-3 py-3 pr-10 text-sm text-palette-cream [color-scheme:dark] focus:border-palette-sage focus:outline-none';
const compareSelectChevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23787867' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")";

const PerceptionLineChart = dynamic(
  () => import('./stats/PerceptionLineChart'),
  { ssr: false }
);
const ModuleProgressBars = dynamic(
  () => import('./stats/ModuleProgressBars'),
  { ssr: false }
);

type Point = {
  label: string;
  text?: string;
  number: number | null;
  assessmentId?: string;
  completedAt?: string | null;
  photoKey?: string;
  photoMeta?: { bodySide?: string; orientation?: string } | null;
  levelIndex?: number | null;
  levelCount?: number;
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
  processComplete?: boolean;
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
    moment?: string;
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
  perception: { id: string; label: string; prompt?: string; shortLabel?: string; points: Point[] }[];
  comparison: {
    testId: string;
    name: string;
    before: string;
    after: string;
    change: string;
  }[];
  perceptionComparison: { key: string; label: string; prompt?: string; change: string }[];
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
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (utcDay + 6) % 7;
}


function formatDate(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function SectionCard({
  eyebrow,
  title,
  children,
  delay = 0,
  compact = false,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  delay?: number;
  compact?: boolean;
}) {
  return (
    <Reveal
      delay={delay}
      className={`mt-8 md:mt-10 ${
        compact
          ? 'rounded-[1.5rem] border border-white/[0.08] bg-white/[0.04] px-4 py-3 md:px-5 md:py-3'
          : cardClass
      }`}
    >
      <p className={hubEyebrow}>{eyebrow}</p>
      <h2 className={`${compact ? 'mt-1 font-montserrat text-[1.15rem] font-medium leading-tight tracking-tight text-palette-cream' : `mt-2 ${hubSectionTitle}`}`}>{title}</h2>
      <div className={compact ? 'mt-2' : 'mt-6'}>{children}</div>
    </Reveal>
  );
}

function deltaChip(resultType: string, before?: Point, after?: Point) {
  if (typeof before?.number !== 'number' || typeof after?.number !== 'number') return '';
  const delta = after.number - before.number;
  const unit = resultType === 'seconds_bilateral' ? 's' : 'rep';
  return `${delta > 0 ? '+' : ''}${delta} ${unit}`;
}

function bestLevelPoint(points: Point[]) {
  return points.reduce<Point | null>((best, point) => {
    if (typeof point.levelIndex !== 'number') return best;
    if (!best || (best.levelIndex ?? -1) < point.levelIndex) return point;
    return best;
  }, null);
}

const LONG_ANSWERS = new Set(['goal', 'discomfort', 'reflection', 'trains']);

function buildDemoStats(vista: string): ActivityStats | null {
  if (vista === 'vacia') {
    return {
      practiceMinutesTotal: 0,
      practiceMinutesThisWeek: 0,
      activeDaysThisWeek: 0,
      weeklyGoalDays: 2,
      activeWeeksTotal: 0,
      classesCompleted: 0,
      livesAttended: 0,
      processWeek: 1,
      processComplete: false,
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
      activeWeeksTotal: 3,
      classesCompleted: 4,
      livesAttended: 1,
      processWeek: 3,
      processComplete: false,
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
      activeWeeksTotal: 12,
      classesCompleted: 28,
      livesAttended: 6,
      processWeek: 12,
      processComplete: true,
      moduleProgress: { percibir: 100, ordenar: 100, construir: 85 },
      practiceDaysByProcessWeek: days,
      practiceMinutesByDayKey: minutes,
    };
  }
  return null;
}

function ConstancyGrid({
  processWeek,
  processComplete,
  byWeek,
  minutesByDay,
}: {
  processWeek: number;
  processComplete?: boolean;
  byWeek: Record<string, string[]>;
  minutesByDay: Record<string, number>;
}) {
  const current = processComplete ? 0 : Math.min(12, Math.max(1, processWeek || 1));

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
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-[14px] text-palette-cream/60">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[3px] bg-palette-sage-cream/45" /> Poco
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[3px] bg-palette-sage-cream/70" /> Medio
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[3px] bg-palette-sage-cream" /> Más minutos
        </span>
      </div>

      <div className="hidden md:block">
        <div className="flex w-max items-start gap-1">
          <div className="flex w-5 flex-col gap-1 pt-5">
            {WEEKDAY_LABELS.map((label) => (
              <span
                key={label}
                className="flex h-4 items-center font-montserrat text-[14px] font-medium leading-none text-palette-cream/60"
              >
                {label}
              </span>
            ))}
          </div>
          {Array.from({ length: 12 }, (_, weekIdx) => {
            const week = weekIdx + 1;
            const isCurrent = week === current;
            return (
              <div
                key={`col-${week}`}
                className={`flex flex-col gap-1 ${
                  isCurrent ? 'rounded-md border border-palette-sage-cream/70 px-0.5 py-0.5' : 'px-0.5 py-0.5'
                }`}
              >
                <span
                  className={`h-4 text-center font-montserrat text-[14px] font-medium leading-none ${
                    isCurrent ? 'text-palette-sage-cream' : 'text-palette-cream/60'
                  }`}
                >
                  S{week}
                </span>
                {WEEKDAY_LABELS.map((_, dayIdx) => {
                  const hit = cells.get(`${week}-${dayIdx}`);
                  return (
                    <HeatCell
                      key={`${week}-${dayIdx}`}
                      minutes={hit ? hit.minutes : null}
                      future={current > 0 && week > current}
                      title={hit?.dayKey}
                      delay={0.01 * (weekIdx + dayIdx * 0.3)}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="md:hidden">
        <div className="mb-1 flex w-max gap-1 pl-8">
          {WEEKDAY_LABELS.map((label) => (
            <span
              key={`mh-${label}`}
              className="w-4 text-center font-montserrat text-[14px] font-medium text-palette-cream/60"
            >
              {label}
            </span>
          ))}
        </div>
        <div className="flex w-max flex-col gap-1">
          {Array.from({ length: 12 }, (_, weekIdx) => {
            const week = weekIdx + 1;
            const isCurrent = week === current;
            return (
              <div
                key={`mrow-${week}`}
                className={`flex items-center gap-1 ${
                  isCurrent ? 'rounded-md border border-palette-sage-cream/70 px-1 py-0.5' : 'px-1 py-0.5'
                }`}
              >
                <span
                  className={`w-6 font-montserrat text-[14px] font-medium ${
                    isCurrent ? 'text-palette-sage-cream' : 'text-palette-cream/60'
                  }`}
                >
                  S{week}
                </span>
                {WEEKDAY_LABELS.map((_, dayIdx) => {
                  const hit = cells.get(`${week}-${dayIdx}`);
                  return (
                    <HeatCell
                      key={`m-${week}-${dayIdx}`}
                      minutes={hit ? hit.minutes : null}
                      future={current > 0 && week > current}
                      delay={0.012 * (weekIdx + dayIdx)}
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
    if (res.status === 401 && typeof window !== 'undefined') {
      const next = window.location.pathname + window.location.search;
      saveRedirectUrl(next);
      router.push(`/iniciar-sesion?callbackUrl=${encodeURIComponent(next)}`);
    }
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir');
    setData(json);
    if (json.selected?.from && json.selected.from !== from) setFrom(json.selected.from);
    if (json.selected?.to && json.selected.to !== to) setTo(json.selected.to);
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
  const practice = summarizePractice(stats);
  const processWeek = Math.min(12, Math.max(1, stats?.processWeek || 1));
  const processComplete = Boolean(stats?.processComplete);
  const practiceDaysTotal = practice.practiceDaysTotal;
  const hasActivity =
    practiceDaysTotal > 0 ||
    practice.classesCompleted > 0 ||
    practice.practiceMinutesTotal > 0;
  const practicaHref = cursoContenidoPath(slug);
  const demoEvaluation = vista === 'semana12';
  const compareFrom = from || data?.selected?.from || data?.timeline?.[0]?.id || '';
  const compareTo = to || data?.selected?.to || data?.timeline?.[data.timeline.length - 1]?.id || '';

  useEffect(() => {
    if (!stats || process.env.NODE_ENV === 'production') return;
    const errors = progressConsistencyErrors({
      ...stats,
      practiceMinutesTotal: practice.practiceMinutesTotal,
    });
    if (practiceDaysTotal !== practice.practiceDaysTotal) {
      errors.push('El resumen y la grilla no cuentan los mismos días.');
    }
    if (errors.length) console.warn('[progreso]', errors.join(' '));
  }, [stats, practice.practiceDaysTotal, practice.practiceMinutesTotal, practiceDaysTotal]);

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug} theme="dark">
        <div className="relative min-h-screen overflow-hidden bg-palette-ink font-montserrat text-palette-cream">
          <CursoAmbientGlow />

          <main className={`relative ${CURSO_APP_CONTENT_CLASS} pb-28 pt-24 md:pb-24 md:pt-28`}>
            <Reveal>
              <h1 className="font-montserrat text-[clamp(2rem,5vw,2.75rem)] font-medium leading-[1.08] tracking-tight text-white">
                Tu progreso
              </h1>
              <p className={`mt-3 max-w-xl ${hubBodyMuted}`}>
                Lo que vas construyendo, semana a semana.
              </p>
            </Reveal>

            {error ? (
              <p className="mt-6 text-[15px] text-red-300">{error}</p>
            ) : null}
            {!data && !demoStats ? (
              <div className="mt-10 h-40 animate-pulse rounded-[1.5rem] bg-white/5" />
            ) : null}

            {stats ? (
              <Reveal delay={0.05} className="mt-8 md:mt-10">
                <ProgressSummaryCards
                  processWeek={processWeek}
                  processComplete={processComplete}
                  activeDaysThisWeek={stats.activeDaysThisWeek}
                  weeklyGoalDays={stats.weeklyGoalDays}
                  practiceDaysTotal={practiceDaysTotal}
                  classesCompleted={practice.classesCompleted}
                  hasActivity={hasActivity}
                  practicaHref={practicaHref}
                />
              </Reveal>
            ) : null}

            {stats ? (
              <SectionCard eyebrow="Práctica" title="Constancia" delay={0.08} compact>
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
                    <p className={`mb-3 ${hubBodyMuted}`}>
                      {practice.paintedWeeks}{' '}
                      {practice.paintedWeeks === 1
                        ? 'semana activa'
                        : 'semanas activas'}{' '}
                      · {practiceDaysTotal}{' '}
                      {practiceDaysTotal === 1 ? 'día' : 'días'}
                      {practice.practiceMinutesTotal > 0
                        ? ` · ${practice.practiceMinutesTotal} min`
                        : ''}
                    </p>
                    <ConstancyGrid
                      processWeek={processWeek}
                      processComplete={processComplete}
                      byWeek={stats.practiceDaysByProcessWeek || {}}
                      minutesByDay={stats.practiceMinutesByDayKey || {}}
                    />
                  </>
                )}
              </SectionCard>
            ) : null}

            {data || demoEvaluation ? (
              <SectionCard eyebrow="Cuerpo" title="Evaluación" delay={0.1}>
                {data?.current ? (
                  <Link
                    href={data.current.href}
                    className="group mb-6 flex flex-col gap-1 rounded-[1.25rem] border border-palette-sage-cream/40 bg-gradient-to-br from-palette-sage-cream/20 to-transparent px-5 py-5 shadow-[0_0_40px_-16px_rgba(232,233,212,0.55)] transition hover:from-palette-sage-cream/25"
                  >
                    <span className="font-montserrat text-[14px] font-medium text-palette-sage-cream">
                      Pendiente
                    </span>
                    <span className="font-montserrat text-[18px] font-medium tracking-tight text-white">
                      {data.current.label}
                    </span>
                    <span className="mt-2 text-[13px] text-palette-sage-cream transition group-hover:translate-x-0.5">
                      Continuar →
                    </span>
                  </Link>
                ) : null}

                {data?.tests?.length ? (
                  <div>
                    <h3 className={hubSectionTitle}>Tu cambio</h3>
                    <p className={`mt-2 ${hubBodyMuted}`}>
                      De la evaluación inicial a la última.
                    </p>
                    {data.options.length > 1 ? (
                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block text-[14px] text-palette-cream/65">
                          Desde
                          <select
                            className={compareSelectClass}
                            style={{ backgroundImage: compareSelectChevron }}
                            value={compareFrom}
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
                            className={compareSelectClass}
                            style={{ backgroundImage: compareSelectChevron }}
                            value={compareTo}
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
                    ) : null}
                    <ul className="mt-6 space-y-5">
                      {data.tests.map((test) => {
                        const before = test.points.find((point) => point.assessmentId === compareFrom) || test.points[0];
                        const after = test.points.find((point) => point.assessmentId === compareTo) || test.points[test.points.length - 1];
                        const chip = test.resultType === 'level' ? '' : deltaChip(test.resultType, before, after);
                        const best = test.resultType === 'level' ? bestLevelPoint(test.points) : null;
                        const showBest =
                          best &&
                          after &&
                          typeof after.levelIndex === 'number' &&
                          typeof best.levelIndex === 'number' &&
                          after.levelIndex < best.levelIndex;
                        const steps = before?.levelCount || after?.levelCount || 0;
                        return (
                          <li key={test.id} className="border-b border-white/10 pb-5 last:border-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <p className={hubBlockTitle}>{test.name}</p>
                              {chip ? (
                                <span className="rounded-full bg-palette-sage-cream/15 px-2.5 py-1 font-montserrat text-[14px] font-medium text-palette-sage-cream">
                                  {chip}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-2 font-montserrat text-[15px] leading-snug">
                              <span className="text-palette-cream/70">{before?.text || 'Sin dato'}</span>
                              <span className="mx-2 text-palette-cream/40">→</span>
                              <span className="font-medium text-palette-sage-cream">{after?.text || 'Sin dato'}</span>
                            </p>
                            {test.resultType === 'level' && steps > 0 ? (
                              <div className="mt-3 flex gap-1" aria-hidden>
                                {Array.from({ length: steps }, (_, index) => {
                                  const reached = typeof after?.levelIndex === 'number' && index <= after.levelIndex;
                                  const initial = before?.levelIndex === index;
                                  return (
                                    <span
                                      key={index}
                                      className={`h-2 flex-1 rounded-full ${
                                        reached ? 'bg-palette-sage-cream' : 'bg-white/10'
                                      } ${initial ? 'ring-1 ring-palette-cream/50' : ''}`}
                                    />
                                  );
                                })}
                              </div>
                            ) : null}
                            {showBest ? (
                              <p className={`mt-2 ${hubMeta}`}>Tu mejor marca: {best?.text}</p>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                    {data.perception.length ? (
                      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                        {data.perception.map((item) => {
                          const before = item.points.find((point) => point.assessmentId === compareFrom) || item.points[0];
                          const after = item.points.find((point) => point.assessmentId === compareTo) || item.points[item.points.length - 1];
                          return (
                            <div key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3">
                              <p className="font-montserrat text-[14px] text-palette-cream/65">{item.label}</p>
                              <p className="mt-1 font-montserrat text-[22px] font-medium tracking-tight text-white">
                                {before?.number ?? '—'}
                                <span className="mx-1 text-palette-cream/40">→</span>
                                <span className="text-palette-sage-cream">{after?.number ?? '—'}</span>
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : demoEvaluation ? (
                  <div>
                    <h3 className={hubSectionTitle}>Tu cambio</h3>
                    <p className={`mt-2 ${hubBodyMuted}`}>De la evaluación inicial a la última.</p>
                  </div>
                ) : (
                  <p className={hubBodyMuted}>
                    Cuando completes una evaluación, el recorrido queda guardado acá.
                  </p>
                )}

                {data?.tests?.some((test) => test.photoEnabled) ? (
                  <div className="mt-8 border-t border-white/10 pt-6">
                    <h3 className={hubSectionTitle}>Fotos</h3>
                    <p className={`mt-2 ${hubBodyMuted}`}>
                      Antes y después, de costado, en plegado, sentadilla y hombros.
                    </p>
                    {data.tests.filter((test) => test.photoEnabled).map((test) => {
                      const photoPoints = test.points.filter((point) => point.photoKey);
                      const first = photoPoints[0];
                      const last = photoPoints[photoPoints.length - 1];
                      const pair = first && last && first.photoKey !== last.photoKey ? [first, last] : first ? [first] : [];
                      if (!pair.length) {
                        return (
                          <p key={`photos-${test.id}`} className={`mt-4 ${hubBodyMuted}`}>
                            {test.name}: todavía no hay una foto guardada.
                          </p>
                        );
                      }
                      return (
                        <div key={`photos-${test.id}`} className="mt-5">
                          <p className={hubBlockTitle}>{test.name}</p>
                          <div className="mt-3 grid grid-cols-2 gap-3">
                            {pair.map((point, index) => (
                              <div
                                key={`${point.label}-${point.photoKey}`}
                                className="relative overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10"
                                data-ph-block
                              >
                                <AssessmentPhotoThumb slug={slug} photoKey={point.photoKey || ''} />
                                <div className="flex items-center justify-between bg-white/[0.06] px-3 py-2">
                                  <div>
                                    <p className="font-montserrat text-[14px] font-medium text-palette-cream">
                                      {pair.length === 1 ? point.label : index === 0 ? 'Antes' : 'Después'}
                                    </p>
                                    <p className={hubMeta}>{point.label}</p>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Borrar foto de ${test.name}`}
                                    disabled={busyKey === point.photoKey}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-palette-cream/70 transition hover:bg-white/10 hover:text-palette-cream disabled:opacity-50"
                                    onClick={() => point.photoKey && deletePhoto(point.photoKey)}
                                  >
                                    {busyKey === point.photoKey ? '…' : '×'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {data?.timeline?.length ? (
                  <details className="mt-8 border-t border-white/10 pt-6">
                    <summary className="cursor-pointer font-montserrat text-[16px] font-medium text-palette-cream">
                      Ver todas las evaluaciones
                    </summary>
                    <ol className="mt-5 space-y-6">
                      {data.timeline.map((item) => {
                        const answers = (item.answers || []).filter((answer) => answer.value);
                        const reflectionAlready =
                          Boolean(item.reflection) &&
                          answers.some(
                            (answer) =>
                              answer.questionId === 'reflection' || answer.value === item.reflection
                          );
                        return (
                          <li key={item.id} className="border-b border-white/10 pb-5 last:border-0">
                            <p className={hubBlockTitle}>{item.label}</p>
                            {item.completedAt ? (
                              <p className={`mt-1 ${hubMeta}`}>{formatDate(item.completedAt)}</p>
                            ) : null}
                            <dl className="mt-3 space-y-2">
                              {answers
                                .filter((answer) => !LONG_ANSWERS.has(answer.questionId))
                                .map((answer) => (
                                  <div key={answer.questionId} className="grid grid-cols-1 gap-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                                    <dt className="font-montserrat text-[14px] text-palette-cream/65">{answer.promptSnapshot}</dt>
                                    <dd className="font-montserrat text-[14px] text-palette-cream">{answer.value}</dd>
                                  </div>
                                ))}
                            </dl>
                            {answers
                              .filter((answer) => LONG_ANSWERS.has(answer.questionId))
                              .map((answer) => (
                                <p key={answer.questionId} className={`mt-3 ${hubBody}`}>
                                  {answer.value}
                                </p>
                              ))}
                            {!answers.length && item.context?.trainsNow ? (
                              <p className={`mt-3 ${hubBody}`}>{item.context.trainsNow}</p>
                            ) : null}
                            {!answers.length && item.context?.goal ? (
                              <p className={`mt-2 ${hubBody}`}>{item.context.goal}</p>
                            ) : null}
                            {!answers.length && item.context?.discomfort ? (
                              <p className={`mt-2 ${hubBody}`}>{item.context.discomfort}</p>
                            ) : null}
                            {item.reflection && !reflectionAlready ? (
                              <p className={`mt-3 ${hubBody}`}>{item.reflection}</p>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                  </details>
                ) : null}

                {data?.perception?.length ? (
                  <div className="mt-8 border-t border-white/10 pt-6">
                    <h3 className={hubSectionTitle}>Cómo te sentís</h3>
                    <div className="mt-5">
                      <PerceptionLineChart
                        series={data.perception.map((item) => ({
                          id: item.id,
                          label: item.label,
                          prompt: item.prompt,
                          points: item.points,
                        }))}
                      />
                    </div>
                  </div>
                ) : null}
              </SectionCard>
            ) : null}

            {stats ? (
              <SectionCard eyebrow="Camino" title="Módulos" delay={0.12}>
                {(Number(stats.moduleProgress?.percibir) || 0) +
                  (Number(stats.moduleProgress?.ordenar) || 0) +
                  (Number(stats.moduleProgress?.construir) || 0) ===
                0 ? (
                  <div className="flex flex-col items-start gap-4">
                    <p className={hubBodyMuted}>
                      Los módulos se van llenando a medida que practicás
                    </p>
                    <Link href={practicaHref} className={hubPrimaryCta}>
                      Ir a practicar
                    </Link>
                  </div>
                ) : (
                  <ModuleProgressBars
                    modules={(['percibir', 'ordenar', 'construir'] as const).map(
                      (key) => ({
                        key,
                        label: MODULE_LABELS[key],
                        percent: Number(stats.moduleProgress?.[key]) || 0,
                      })
                    )}
                  />
                )}
              </SectionCard>
            ) : null}

            {data?.quests || demoStats ? (
              <SectionCard eyebrow="Práctica con sentido" title="Desafíos" delay={0.14}>
                {(data?.quests?.active || []).length === 0 && !demoStats ? (
                  <p className={hubBodyMuted}>No hay desafíos activos ahora.</p>
                ) : null}
                {demoStats &&
                vista === 'semana3' &&
                !(data?.quests?.active || []).length ? (
                  <ul className="space-y-4">
                    <li className="border-b border-white/10 pb-5">
                      <p className={hubBlockTitle}>Dos días esta semana</p>
                      <p className={`mt-1.5 ${hubBodyMuted}`}>
                        Sumá práctica en dos días distintos.
                      </p>
                      <p className="mt-3 font-montserrat text-[14px] font-medium text-palette-cream">
                        1 de 2
                      </p>
                    </li>
                  </ul>
                ) : null}
                {(data?.quests?.active || []).length > 0 ? (
                  <ul className="space-y-4">
                    {data!.quests!.active.slice(0, 3).map((q) => (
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
                      </li>
                    ))}
                  </ul>
                ) : null}

                {(data?.quests?.completed || []).length > 0 ? (
                  <div className="mt-10">
                    <p className="font-montserrat text-[15px] font-medium text-palette-cream">Logrados</p>
                    <ul className="mt-4 space-y-4">
                      {data!.quests!.completed.map((q) => (
                        <li
                          key={q.id}
                          className="rounded-xl border border-palette-sage-cream/20 bg-palette-sage-cream/[0.06] px-4 py-3"
                        >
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
