'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRightIcon, ChevronUpIcon, PlayIcon } from '@heroicons/react/24/outline';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { useAuth } from '../../../hooks/useAuth';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import { CURSO_APP_CONTENT_CLASS, cursoAppDisplayName } from '../../../lib/cursoAppNav';
import { formatDisplayFirstName } from '../../../lib/formatDisplayTitle';
import { cursoContenidoPath, cursoProgresoPath, isReservedCursoSegment } from '../../../lib/cursoPaths';
import { escuelaAprenderPath, escuelaEntrenarPath, escuelaHomePath } from '../../../lib/escuelaPaths';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import CursoAppShell from './CursoAppShell';
import AssessmentNotice from './AssessmentNotice';
import {
  AchievementGlow,
  CursoAmbientGlow,
} from './cursoAppViz';
import WeekTracker from './stats/WeekTracker';
import { capturePostHog } from '../../../lib/analytics/posthogClient';
import { PH } from '../../../lib/analytics/events';

type ContinueClass = {
  classId: string;
  name: string;
  programName: string;
  slug: string;
  href: string;
  thumbnail: string;
  durationMin: number | null;
  eyebrow: string;
};

type Invite = {
  kind: 'mentoria' | 'curso';
  title: string;
  text: string;
  cta: string;
  href: string;
};

type PendingItem = {
  id: string;
  title: string;
  cta: string;
  href: string;
};

type ActivityStats = {
  activeDaysThisWeek: number;
  weeklyGoalDays: number;
  activeDayKeysThisWeek: string[];
  weekDayKeys: string[];
};

type QuestNext = {
  id?: string;
  title: string;
  description?: string;
  progress?: number;
  target?: number;
  status?: string;
  completionMessage?: string;
  completionSeen?: boolean;
};

type QuestsPayload = {
  next?: QuestNext | null;
  justCompleted?: QuestNext | null;
};

type AssessmentNoticePayload = {
  href: string;
  title: string;
  detail: string;
  moment: string;
  sequence: number;
};

function greetingForName(firstName: string | null, now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat('es-UY', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'America/Montevideo',
    }).format(now)
  );
  const hello =
    hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  return firstName ? `${hello}, ${firstName}` : hello;
}

export default function CursoHome({
  slug,
  homeEndpoint,
}: {
  slug: string;
  homeEndpoint?: string;
}) {
  const router = useRouter();
  const auth = useAuth();
  const reduce = useReducedMotion();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [continueClass, setContinueClass] = useState<ContinueClass | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [programName, setProgramName] = useState(cursoAppDisplayName(slug));
  const [hasCourseAccess, setHasCourseAccess] = useState(true);
  const [nextGroupLabel, setNextGroupLabel] = useState<string | null>(null);
  const [activityStats, setActivityStats] = useState<ActivityStats | null>(null);
  const [quests, setQuests] = useState<QuestsPayload | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);
  const [dismissedCompletion, setDismissedCompletion] = useState(false);
  const [trainingSlug, setTrainingSlug] = useState(slug);
  const [assessmentNotice, setAssessmentNotice] = useState<AssessmentNoticePayload | null>(null);
  const [entrenamientoCierre, setEntrenamientoCierre] = useState('');
  const [showNotice, setShowNotice] = useState(false);
  const statsSlug = trainingSlug || slug;

  const firstName = formatDisplayFirstName(auth.user?.name) || null;

  useEffect(() => {
    if (!auth.user) auth.fetchUser();
  }, [auth.user]);

  useEffect(() => {
    if (loading || !assessmentNotice) {
      setShowNotice(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setShowNotice(true), 320);
    return () => window.clearTimeout(timer);
  }, [loading, assessmentNotice]);

  useEffect(() => {
    if (!homeEndpoint && isReservedCursoSegment(slug)) {
      router.replace(escuelaHomePath());
    }
  }, [homeEndpoint, router, slug]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!homeEndpoint && isReservedCursoSegment(slug)) return;
      setError('');
      try {
        const res = await fetch(homeEndpoint || `/api/curso/${encodeURIComponent(slug)}/inicio`, {
          credentials: 'include',
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (res.status === 401) {
          if (typeof window !== 'undefined') {
            saveRedirectUrl(window.location.pathname);
          }
          router.push('/iniciar-sesion');
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo cargar');
        }

        setContinueClass(data.continueClass || null);
        setInvite(data.invite || null);
        setPending(Array.isArray(data.pending) ? data.pending : []);
        setHasCourseAccess(data.hasCourseAccess !== false);
        setNextGroupLabel(
          typeof data.nextGroupLabel === 'string' && data.nextGroupLabel.trim()
            ? data.nextGroupLabel.trim()
            : null
        );
        setActivityStats(data.activityStats || null);
        setQuests(data.quests || null);
        setAssessmentNotice(data.evaluacion?.notice || null);
        setEntrenamientoCierre(
          data.entrenamiento?.clasesCerradas
            ? data.entrenamiento.mensajeCierre || 'Las clases se abren el 5 de enero.'
            : ''
        );
        if (typeof data.trainingSlug === 'string' && data.trainingSlug.trim()) {
          setTrainingSlug(data.trainingSlug.trim());
        }
        if (data.escuela?.nombre) setProgramName(data.escuela.nombre);
        else if (data.programName) setProgramName(data.programName);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [homeEndpoint, slug, router]);

  const metaParts = [
    continueClass?.durationMin ? `${continueClass.durationMin} min` : null,
    continueClass?.programName || programName,
  ].filter(Boolean);

  const updateWeeklyGoal = async (days: number) => {
    if (savingGoal || !activityStats) return;
    setSavingGoal(true);
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(statsSlug)}/stats`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weeklyGoalDays: days }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.stats) {
        setActivityStats(data.stats);
        capturePostHog(PH.weeklyGoalChanged, { weeklyGoalDays: days, slug: statsSlug });
      }
    } finally {
      setSavingGoal(false);
    }
  };

  const weekDone = activityStats?.activeDaysThisWeek || 0;
  const weekGoal = activityStats?.weeklyGoalDays || 2;
  const weekMet = weekDone >= weekGoal;

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell
        slug={slug}
        theme="dark"
        programName={programName}
        hasCourseAccess={hasCourseAccess}
      >
        <div className="relative min-h-screen overflow-hidden bg-palette-ink font-montserrat text-palette-cream">
          <CursoAmbientGlow />

          <main className={`relative ${CURSO_APP_CONTENT_CLASS} pb-36 pt-24 md:pb-28 md:pt-28`}>
            <div>
              <p className="font-montserrat text-[12px] font-medium uppercase tracking-[0.18em] text-palette-sage-cream/80">
                {programName}
              </p>
              <h1 className="mt-2 font-montserrat text-[clamp(2.6rem,7vw,4rem)] font-semibold leading-[1.02] tracking-tight text-white">
                {greetingForName(firstName)}
              </h1>
            </div>

            {error ? (
              <p className="mt-6 text-[16px] text-red-300">{error}</p>
            ) : null}

            {loading ? (
              <div className="mt-8 animate-pulse space-y-4 motion-reduce:animate-none" aria-hidden>
                <div className="h-4 w-36 rounded-full bg-white/10" />
                <div className="aspect-[16/10] rounded-[1.75rem] bg-white/[0.06]" />
                <div className="h-36 rounded-[1.75rem] bg-white/[0.04]" />
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
            {continueClass ? (
              <div className="mt-8 md:mt-10">
                <p className="mb-4 font-montserrat text-[clamp(1.15rem,2.5vw,1.45rem)] font-semibold tracking-tight text-white">
                  Tu siguiente clase
                </p>
                <Link
                  href={continueClass.href}
                  className="group relative block overflow-hidden rounded-[1.75rem] bg-[#1a1a17] ring-1 ring-white/10 transition hover:ring-palette-sage-cream/40"
                >
                  <div className="relative aspect-[16/10] w-full md:aspect-[21/9]">
                    {continueClass.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={continueClass.thumbnail}
                        alt=""
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#2a2a24] via-[#1a1a16] to-[#0e0e0c]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent md:hidden" />
                    <div className="absolute inset-0 flex items-end p-6 md:items-center md:p-10">
                      <div className="max-w-md">
                        <h2 className="font-montserrat text-[clamp(1.5rem,3.5vw,2.15rem)] font-medium leading-tight tracking-tight text-white">
                          {continueClass.name}
                        </h2>
                        {metaParts.length ? (
                          <p className="mt-2 text-[15px] text-white/70">
                            {metaParts.join(' · ')}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <motion.span
                      className="absolute right-5 top-1/2 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-palette-sage-cream text-palette-ink shadow-[0_0_32px_-4px_rgba(232,233,212,0.7)] transition group-hover:scale-105 md:right-10 md:h-16 md:w-16"
                      animate={
                        reduce
                          ? undefined
                          : {
                              boxShadow: [
                                '0 0 28px -4px rgba(232,233,212,0.45)',
                                '0 0 40px -2px rgba(232,233,212,0.75)',
                                '0 0 28px -4px rgba(232,233,212,0.45)',
                              ],
                            }
                      }
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <PlayIcon className="h-7 w-7 md:h-8 md:w-8" aria-hidden />
                    </motion.span>
                  </div>
                </Link>
              </div>
            ) : null}

            {hasCourseAccess && activityStats ? (
              <div className="mt-8 md:mt-10">
                <section className="overflow-hidden rounded-[1.75rem] border border-white/[0.08] bg-white/[0.04] px-5 py-6 md:px-7 md:py-7">
                  <WeekTracker
                    weekDayKeys={activityStats.weekDayKeys || []}
                    activeDayKeys={activityStats.activeDayKeysThisWeek || []}
                    activeDays={weekDone}
                    weeklyGoal={weekGoal}
                  />
                  <div className="mt-6">
                    <p className="mb-2 font-montserrat text-[12px] text-palette-cream/50">
                      Meta semanal
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Días de práctica por semana"
                      className="inline-flex rounded-full border border-white/12 bg-black/30 p-1"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => {
                        const selected = weekGoal === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={savingGoal}
                            onClick={() => {
                              if (n !== weekGoal) updateWeeklyGoal(n);
                            }}
                            className={`relative min-h-[40px] min-w-[36px] rounded-full px-2.5 font-montserrat text-[13px] font-medium tabular-nums transition disabled:opacity-60 sm:min-w-[40px] ${
                              selected
                                ? 'bg-palette-sage-cream text-palette-ink shadow-[0_0_20px_-6px_rgba(232,233,212,0.7)]'
                                : 'text-palette-cream/55 hover:bg-white/[0.06] hover:text-palette-cream'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                    {weekMet ? (
                      <p className="mt-3 font-montserrat text-[13px] font-medium text-palette-sage-cream">
                        Meta alcanzada esta semana
                      </p>
                    ) : null}
                  </div>
                </section>
              </div>
            ) : null}

            {quests?.justCompleted &&
            !quests.justCompleted.completionSeen &&
            !dismissedCompletion ? (
              <div className="mt-6">
                <AchievementGlow>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-palette-sage-cream">
                    Logrado
                  </p>
                  <p className="mt-1 text-[17px] font-medium text-white">
                    {quests.justCompleted.title}
                  </p>
                  {quests.justCompleted.completionMessage ? (
                    <p className="mt-2 text-[15px] leading-relaxed text-white/80">
                      {quests.justCompleted.completionMessage}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="mt-3 text-[13px] font-semibold text-white/70 underline-offset-2 hover:underline"
                    onClick={async () => {
                      setDismissedCompletion(true);
                      if (quests.justCompleted?.id) {
                        capturePostHog(PH.questCompleted, {
                          questId: quests.justCompleted.id,
                          slug,
                        });
                        await fetch(`/api/curso/${encodeURIComponent(statsSlug)}/quests`, {
                          method: 'PATCH',
                          credentials: 'include',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            userQuestId: quests.justCompleted.id,
                            completionSeen: true,
                          }),
                        }).catch(() => null);
                      }
                    }}
                  >
                    Entendido
                  </button>
                </AchievementGlow>
              </div>
            ) : null}

            {pending.length > 0 ? (
              <div className="mt-8">
                <ul className="space-y-3">
                  {pending.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-3 rounded-2xl border border-palette-sage-cream/25 bg-palette-sage-cream/[0.08] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <p className="text-[16px] leading-snug text-white/90">{item.title}</p>
                      <Link
                        href={item.href}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-palette-sage-cream px-5 text-[13px] font-semibold text-palette-ink transition hover:bg-palette-cream"
                      >
                        {item.cta}
                        <ArrowRightIcon className="h-4 w-4" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {nextGroupLabel ? (
              <p className="mt-6 text-[15px] text-white/65">{nextGroupLabel}</p>
            ) : null}

            {entrenamientoCierre ? (
              <p className="mt-6 text-[15px] text-white/80">{entrenamientoCierre}</p>
            ) : null}

            {hasCourseAccess ? (
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={slug === CUERPO_AUTONOMO_COURSE_SLUG ? escuelaAprenderPath() : cursoContenidoPath(slug)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 px-5 text-[13px] font-semibold text-white transition hover:border-white/40 hover:bg-white/[0.04]"
                >
                  {slug === CUERPO_AUTONOMO_COURSE_SLUG ? 'Ir a formación' : 'Ir a la práctica'}
                </Link>
                {slug === CUERPO_AUTONOMO_COURSE_SLUG ? (
                  <Link
                    href={escuelaEntrenarPath()}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 px-5 text-[13px] font-semibold text-white transition hover:border-white/40 hover:bg-white/[0.04]"
                  >
                    Ir a entrenar
                  </Link>
                ) : null}
                <Link
                  href={cursoProgresoPath(slug)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-palette-sage-cream/40 bg-palette-sage-cream/10 px-5 text-[13px] font-semibold text-palette-sage-cream transition hover:bg-palette-sage-cream/20"
                >
                  {slug === CUERPO_AUTONOMO_COURSE_SLUG ? 'Ver mi evolución' : 'Ver mi progreso'}
                </Link>
              </div>
            ) : null}
              </motion.div>
            )}
          </main>

          <AssessmentNotice slug={slug} notice={showNotice ? assessmentNotice : null} />

          {invite ? (
            <div className="fixed inset-x-0 bottom-[5.5rem] z-30 px-3 pt-2 md:bottom-4 md:left-[13.5rem] md:pb-0">
              <Link
                href={invite.href}
                onClick={() => {
                  if (invite.kind === 'mentoria') {
                    capturePostHog(PH.mentoriaCtaClicked, {
                      slug,
                      source: 'home_invite',
                    });
                  } else {
                    capturePostHog(PH.purchaseCtaClicked, {
                      slug,
                      source: 'home_invite',
                    });
                  }
                }}
                className="mx-auto flex max-w-7xl items-center gap-4 rounded-2xl border border-palette-sage-cream/25 bg-[#1c1c18]/95 px-3 py-3 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md sm:px-4 md:px-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-montserrat text-[15px] font-medium text-white">
                    {invite.title}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-white/60 md:text-[14px]">
                    {invite.text}
                  </p>
                </div>
                <span className="hidden shrink-0 rounded-full bg-palette-sage-cream px-4 py-2 text-[12px] font-semibold text-palette-ink sm:inline-flex sm:min-h-[40px] sm:items-center">
                  {invite.cta}
                </span>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-palette-ink sm:hidden">
                  <ChevronUpIcon className="h-5 w-5" aria-hidden />
                </span>
              </Link>
            </div>
          ) : null}
        </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
