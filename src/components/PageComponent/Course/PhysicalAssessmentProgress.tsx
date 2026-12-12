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

const compareSelectClass =
  'mt-1.5 w-full appearance-none rounded-xl border border-white/[0.12] bg-white/[0.05] bg-[length:12px] bg-[right_12px_center] bg-no-repeat px-3 py-3 pr-10 text-sm text-palette-cream [color-scheme:dark] focus:border-palette-sage focus:outline-none';
const compareSelectChevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23787867' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")";

const EvaluationCompareList = dynamic(
  () => import('./stats/EvaluationCompareList'),
  { ssr: false }
);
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

function SectionCard({
  eyebrow,
  title,
  children,
  delay = 0,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <Reveal delay={delay} className={`mt-8 md:mt-10 ${cardClass}`}>
      <p className={hubEyebrow}>{eyebrow}</p>
      <h2 className={`mt-2 ${hubSectionTitle}`}>{title}</h2>
      <div className="mt-6">{children}</div>
    </Reveal>
  );
}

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
      <div className="mb-4 flex flex-wrap items-center gap-4 text-[12px] text-palette-cream/50">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-palette-sage-cream/45" /> Poco
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-palette-sage-cream/70" /> Medio
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-palette-sage-cream" /> Más minutos
        </span>
      </div>

      <div className="hidden min-w-[520px] md:block">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: '2rem repeat(12, minmax(0, 1fr))' }}
        >
          <span />
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={`h-${i}`}
              className={`text-center font-montserrat text-[14px] font-medium ${
                i + 1 === current ? 'text-palette-sage-cream' : 'text-palette-cream/55'
              }`}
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
                return (
                  <HeatCell
                    key={`${week}-${dayIdx}`}
                    minutes={hit ? hit.minutes : null}
                    future={week > current}
                    current={week === current}
                    title={hit?.dayKey}
                    delay={0.01 * (weekIdx + dayIdx * 0.3)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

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
            return (
              <div key={`mrow-${week}`} className="contents">
                <span
                  className={`flex items-center font-montserrat text-[14px] font-medium ${
                    week === current ? 'text-palette-sage-cream' : 'text-palette-cream/55'
                  }`}
                >
                  S{week}
                </span>
                {Array.from({ length: 7 }, (_, dayIdx) => {
                  const hit = cells.get(`${week}-${dayIdx}`);
                  return (
                    <HeatCell
                      key={`m-${week}-${dayIdx}`}
                      minutes={hit ? hit.minutes : null}
                      future={week > current}
                      current={week === current}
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
                  activeDaysThisWeek={stats.activeDaysThisWeek}
                  weeklyGoalDays={stats.weeklyGoalDays}
                  practiceDaysTotal={practiceDaysTotal}
                  classesCompleted={stats.classesCompleted}
                  hasActivity={hasActivity}
                  practicaHref={practicaHref}
                />
              </Reveal>
            ) : null}

            {stats ? (
              <SectionCard eyebrow="Práctica" title="Constancia" delay={0.08}>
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
                      {stats.practiceMinutesTotal > 0
                        ? ` · ${stats.practiceMinutesTotal} min`
                        : ''}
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

            {data || demoEvaluation ? (
              <SectionCard eyebrow="Cuerpo" title="Evaluación" delay={0.1}>
                {data?.current ? (
                  <Link
                    href={data.current.href}
                    className="group mb-6 flex flex-col gap-1 rounded-[1.25rem] border border-palette-sage-cream/40 bg-gradient-to-br from-palette-sage-cream/20 to-transparent px-5 py-5 shadow-[0_0_40px_-16px_rgba(232,233,212,0.55)] transition hover:from-palette-sage-cream/25"
                  >
                    <span className="font-montserrat text-[11px] font-medium uppercase tracking-[0.16em] text-palette-sage-cream">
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

                {demoEvaluation && !data?.timeline?.length ? (
                  <div className="space-y-4">
                    <p className={hubBlockTitle}>Evaluación inicial → Semana 12</p>
                    <p className={hubBodyMuted}>
                      Más estabilidad al sostener. La percepción de esfuerzo bajó.
                    </p>
                    <EvaluationCompareList
                      items={[
                        {
                          id: 'demo-sostener',
                          name: 'Sostener',
                          beforeNumber: 4,
                          afterNumber: 7,
                          beforeLabel: 'Inicio',
                          afterLabel: 'S12',
                          changeText: '+3',
                        },
                      ]}
                    />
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

                {data?.tests?.length ? (
                  <div className="mt-8 border-t border-white/10 pt-8">
                    <EvaluationCompareList
                      items={data.tests.map((test) => {
                        const numeric = test.points.filter(
                          (p) => typeof p.number === 'number'
                        );
                        const first = numeric[0];
                        const last = numeric[numeric.length - 1];
                        const delta =
                          typeof first?.number === 'number' &&
                          typeof last?.number === 'number'
                            ? last.number - first.number
                            : null;
                        return {
                          id: test.id,
                          name: test.name,
                          levelText:
                            test.resultType === 'level'
                              ? test.points
                                  .map((p) => p.text)
                                  .filter(Boolean)
                                  .join(' → ') || null
                              : null,
                          beforeLabel: first?.label || 'Inicial',
                          afterLabel: last?.label || 'Última',
                          beforeNumber:
                            test.resultType === 'level' ? null : first?.number ?? null,
                          afterNumber:
                            test.resultType === 'level' ? null : last?.number ?? null,
                          changeText:
                            delta != null
                              ? `${delta > 0 ? '+' : ''}${delta}${
                                  test.resultType === 'number' ? ' repeticiones' : ''
                                }`
                              : data.comparison.find((c) => c.testId === test.id)?.change,
                        };
                      })}
                    />
                    {data.tests.map((test) => {
                      const photoPoints = test.points.filter((point) => point.photoKey);
                      if (!test.photoEnabled || !photoPoints.length) return null;
                      return (
                        <div key={`photos-${test.id}`} className="mt-6">
                          <p className={hubBlockTitle}>{test.name} · fotos</p>
                          <div className="mt-3 grid grid-cols-2 gap-3">
                            {photoPoints.map((point) => (
                              <div
                                key={`${point.label}-${point.photoKey}`}
                                className="overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10"
                                data-ph-block
                              >
                                <AssessmentPhotoThumb
                                  slug={slug}
                                  photoKey={point.photoKey || ''}
                                />
                                <div className="bg-white/[0.06] px-3 py-2.5">
                                  <p className="font-montserrat text-[14px] font-medium text-palette-cream">
                                    {point.label}
                                  </p>
                                  <p className={hubMeta}>
                                    {formatDate(point.completedAt)}
                                  </p>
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
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {data?.perception?.length ? (
                  <div className="mt-10 border-t border-white/10 pt-8">
                    <p className={hubEyebrow}>Percepción</p>
                    <h3 className={`mt-2 ${hubSectionTitle}`}>Cómo te sentís</h3>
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

                {data && data.options.length > 1 ? (
                  <div className="mt-10 border-t border-white/10 pt-8">
                    <p className={hubEyebrow}>Comparar</p>
                    <h3 className={`mt-2 ${hubSectionTitle}`}>Comparar</h3>
                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-[14px] text-palette-cream/65">
                        Desde
                        <select
                          className={compareSelectClass}
                          style={{ backgroundImage: compareSelectChevron }}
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
                          className={compareSelectClass}
                          style={{ backgroundImage: compareSelectChevron }}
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
                        <article
                          key={item.testId}
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                        >
                          <p className={hubBlockTitle}>{item.name}</p>
                          <p className={`mt-1 ${hubBodyMuted}`}>{item.change}</p>
                        </article>
                      ))}
                      {data.perceptionComparison.map((item) => (
                        <article
                          key={item.key}
                          className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                        >
                          <p className={hubBlockTitle}>{item.label} · {item.change}</p>
                        </article>
                      ))}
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
                    <p className={hubEyebrow}>Logrados</p>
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
