'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRightIcon, ChevronUpIcon, PlayIcon } from '@heroicons/react/24/outline';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { useAuth } from '../../../hooks/useAuth';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import { cursoAppDisplayName } from '../../../lib/cursoAppNav';
import { formatDisplayFirstName } from '../../../lib/formatDisplayTitle';
import { cursoContenidoPath, cursoProgresoPath } from '../../../lib/cursoPaths';
import CursoAppShell from './CursoAppShell';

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

export default function CursoHome({ slug }: { slug: string }) {
  const router = useRouter();
  const auth = useAuth();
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

  const firstName = formatDisplayFirstName(auth.user?.name) || null;

  useEffect(() => {
    if (!auth.user) auth.fetchUser();
  }, [auth.user]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/inicio`, {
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
        if (data.programName) setProgramName(data.programName);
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
  }, [slug, router]);

  const metaParts = [
    continueClass?.durationMin ? `${continueClass.durationMin} min` : null,
    continueClass?.programName || programName,
  ].filter(Boolean);

  const updateWeeklyGoal = async (days: number) => {
    if (savingGoal || !activityStats) return;
    setSavingGoal(true);
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/stats`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weeklyGoalDays: days }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.stats) setActivityStats(data.stats);
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug} theme="dark" programName={programName}>
        <div className="min-h-screen bg-palette-ink font-montserrat text-palette-cream">
          <main className="mx-auto w-full max-w-5xl px-5 pb-36 pt-24 md:px-8 md:pb-28 md:pt-28">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <h1 className="font-montserrat text-[clamp(2rem,5vw,2.75rem)] font-medium leading-[1.1] tracking-tight text-white">
                {greetingForName(firstName)}
              </h1>
            </motion.div>

            {error ? (
              <p className="mt-6 text-[16px] text-red-300">{error}</p>
            ) : null}

            {loading ? (
              <div className="mt-10 h-56 animate-pulse rounded-3xl bg-white/5" />
            ) : null}

            {!loading && hasCourseAccess && activityStats ? (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.04 }}
                className="mt-8"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-montserrat text-[14px] text-white/55">Esta semana</p>
                    <p className="mt-1 font-montserrat text-[22px] font-medium text-white">
                      {activityStats.activeDaysThisWeek} de {activityStats.weeklyGoalDays}{' '}
                      días
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-[13px] text-white/65">
                    Meta
                    <select
                      value={activityStats.weeklyGoalDays}
                      disabled={savingGoal}
                      onChange={(e) => updateWeeklyGoal(Number(e.target.value))}
                      className="min-h-[44px] rounded-xl border border-white/20 bg-white px-3 text-gray-900"
                      aria-label="Días de práctica por semana"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-4 flex gap-2" aria-hidden>
                  {(activityStats.weekDayKeys || []).map((key) => {
                    const active = (activityStats.activeDayKeysThisWeek || []).includes(key);
                    return (
                      <span
                        key={key}
                        className={`h-2.5 w-2.5 rounded-full ${
                          active ? 'bg-palette-sage' : 'bg-white/20'
                        }`}
                      />
                    );
                  })}
                </div>
              </motion.section>
            ) : null}

            {!loading &&
            quests?.justCompleted &&
            !quests.justCompleted.completionSeen &&
            !dismissedCompletion ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 rounded-2xl border border-palette-sage/40 bg-palette-sage/15 px-5 py-4"
              >
                <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-palette-sage">
                  Logrado
                </p>
                <p className="mt-1 text-[16px] font-medium text-white">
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
                      await fetch(`/api/curso/${encodeURIComponent(slug)}/quests`, {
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
              </motion.div>
            ) : null}

            {!loading && quests?.next ? (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.06 }}
                className="mt-6 rounded-2xl bg-white/[0.06] px-5 py-4"
              >
                <p className="text-[13px] text-white/55">Próximo desafío</p>
                <p className="mt-1 text-[17px] font-medium text-white">{quests.next.title}</p>
                {quests.next.description ? (
                  <p className="mt-1 text-[14px] text-white/65">{quests.next.description}</p>
                ) : null}
                {typeof quests.next.progress === 'number' &&
                typeof quests.next.target === 'number' &&
                quests.next.target > 1 ? (
                  <p className="mt-2 text-[13px] text-palette-sage">
                    {quests.next.progress} de {quests.next.target}
                  </p>
                ) : null}
              </motion.section>
            ) : null}

            {!loading && continueClass ? (
              <motion.section
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.05 }}
                className="mt-8 md:mt-10"
              >
                <p className="mb-3 font-montserrat text-[14px] text-white/55">
                  {continueClass.eyebrow}
                </p>
                <Link
                  href={continueClass.href}
                  className="group relative block overflow-hidden rounded-[1.75rem] bg-[#1a1a17]"
                >
                  <div className="relative aspect-[16/10] w-full md:aspect-[21/9]">
                    {continueClass.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={continueClass.thumbnail}
                        alt=""
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#2a2a24] to-[#141411]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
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
                    <span className="absolute right-5 top-1/2 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-white text-palette-ink shadow-lg transition group-hover:scale-105 md:right-10 md:h-16 md:w-16">
                      <PlayIcon className="h-7 w-7 md:h-8 md:w-8" aria-hidden />
                    </span>
                  </div>
                </Link>
              </motion.section>
            ) : null}

            {!loading && pending.length > 0 ? (
              <motion.ul
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="mt-8 space-y-3"
              >
                {pending.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 rounded-2xl bg-white/[0.06] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-[16px] leading-snug text-white/90">{item.title}</p>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-palette-sage px-5 text-[13px] font-semibold text-palette-ink transition hover:bg-palette-sage-soft"
                    >
                      {item.cta}
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                  </li>
                ))}
              </motion.ul>
            ) : null}

            {!loading && nextGroupLabel ? (
              <p className="mt-6 text-[15px] text-white/65">{nextGroupLabel}</p>
            ) : null}

            {!loading && hasCourseAccess ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.12 }}
                className="mt-8 flex flex-wrap gap-3"
              >
                <Link
                  href={cursoContenidoPath(slug)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 px-5 text-[13px] font-semibold text-white transition hover:border-white/40"
                >
                  Ir a la práctica
                </Link>
                <Link
                  href={cursoProgresoPath(slug)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 px-5 text-[13px] font-semibold text-white transition hover:border-white/40"
                >
                  Ver mi progreso
                </Link>
              </motion.div>
            ) : null}
          </main>

          {invite ? (
            <div className="fixed inset-x-0 bottom-[5.5rem] z-30 px-3 pt-2 md:bottom-4 md:left-[13.5rem] md:pb-0">
              <Link
                href={invite.href}
                className="mx-auto flex max-w-5xl items-center gap-4 rounded-2xl border border-white/10 bg-[#1c1c18]/95 px-4 py-3 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md md:px-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-montserrat text-[15px] font-medium text-white">
                    {invite.title}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-white/60 md:text-[14px]">
                    {invite.text}
                  </p>
                </div>
                <span className="hidden shrink-0 rounded-full bg-palette-sage px-4 py-2 text-[12px] font-semibold text-palette-ink sm:inline-flex sm:min-h-[40px] sm:items-center">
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
