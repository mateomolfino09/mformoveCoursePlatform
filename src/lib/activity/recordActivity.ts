import mongoose from 'mongoose';
import ActivityEvent, { ACTIVITY_EVENT_TYPES } from '../../models/activityEventModel.js';
import UserProductStats from '../../models/userProductStatsModel.js';
import CourseClass from '../../models/courseClassModel.js';
import CourseClassProgress from '../../models/courseClassProgressModel.js';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import {
  dayKeyMontevideo,
  weekDayKeysMontevideo,
  weekKeyMontevideo,
} from './montevideo';
import { processIsComplete, processWeekFromInitial } from './processWeek';

export type ActivitySource = 'web' | 'admin' | 'system';

export type RecordActivityInput = {
  userId: string | mongoose.Types.ObjectId;
  productId: string | mongoose.Types.ObjectId;
  type: (typeof ACTIVITY_EVENT_TYPES)[number];
  refId?: string;
  metadata?: Record<string, unknown>;
  source?: ActivitySource;
  occurredAt?: Date;
};

/** Tipos que usan dayKey para no duplicar el mismo día. */
const IDEMPOTENT_DAILY = new Set([
  'class_completed',
  'assessment_started',
  'assessment_completed',
  'live_attended',
  'quest_completed',
  'class_started',
]);

const PRACTICE_TYPES = new Set([
  'class_started',
  'class_progress',
  'class_completed',
]);

function moduleKeyFromTimeline(timelineIndex: number | null | undefined): string {
  if (timelineIndex === 0) return 'percibir';
  if (timelineIndex === 1) return 'ordenar';
  if (timelineIndex === 2) return 'construir';
  return `modulo_${Number(timelineIndex || 0)}`;
}

/**
 * Inserta un evento (idempotente cuando aplica) y actualiza UserProductStats.
 * Devuelve { created, event, stats }.
 */
export async function recordActivity(input: RecordActivityInput) {
  const userId = new mongoose.Types.ObjectId(String(input.userId));
  const productId = new mongoose.Types.ObjectId(String(input.productId));
  const type = input.type;
  if (!ACTIVITY_EVENT_TYPES.includes(type)) {
    throw new Error(`Tipo de evento inválido: ${type}`);
  }

  const occurredAt = input.occurredAt instanceof Date ? input.occurredAt : new Date();
  const refId = String(input.refId || '').trim();
  const source = input.source || 'web';
  const metadata = input.metadata && typeof input.metadata === 'object' ? input.metadata : {};
  const dayKey = IDEMPOTENT_DAILY.has(type) ? dayKeyMontevideo(occurredAt) : '';

  let created = true;
  let event: any = null;

  try {
    event = await ActivityEvent.create({
      userId,
      productId,
      type,
      refId,
      occurredAt,
      dayKey,
      metadata,
      source,
    });
  } catch (err: any) {
    // Duplicado idempotente del mismo día.
    if (err?.code === 11000 && dayKey) {
      created = false;
      event = await ActivityEvent.findOne({
        userId,
        productId,
        type,
        refId,
        dayKey,
      }).lean();
    } else {
      throw err;
    }
  }

  // Side effects en CourseClassProgress
  if (type === 'class_started' || type === 'class_progress' || type === 'class_completed') {
    await syncClassProgress({
      userId,
      productId,
      courseClassId: refId,
      type,
      metadata,
      occurredAt,
    });
  }

  const stats = await recomputeUserProductStats(userId, productId);

  // Desafíos: actualizar progreso / completar (no bloquear si falla).
  let quests = null;
  if (type !== 'quest_completed' && type !== 'class_progress') {
    try {
      const { syncUserQuests } = await import('./quests');
      quests = await syncUserQuests(userId, productId);
    } catch (err) {
      console.error('[activity quests]', err);
    }
  }

  return { created, event, stats, quests };
}

async function syncClassProgress({
  userId,
  productId,
  courseClassId,
  type,
  metadata,
  occurredAt,
}: {
  userId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  courseClassId: string;
  type: string;
  metadata: Record<string, unknown>;
  occurredAt: Date;
}) {
  if (!courseClassId || !mongoose.Types.ObjectId.isValid(courseClassId)) return;

  const positionSec = Number(metadata.positionSec ?? metadata.seconds ?? NaN);
  const watchedDelta = Number(metadata.watchedSeconds ?? metadata.deltaSec ?? NaN);

  const $set: Record<string, unknown> = { updatedAt: occurredAt };
  const $setOnInsert: Record<string, unknown> = {
    productId,
    status: 'started',
    startedAt: occurredAt,
  };
  const $inc: Record<string, number> = {};

  if (Number.isFinite(positionSec) && positionSec >= 0) {
    $set.lastPositionSec = Math.floor(positionSec);
  }
  if (Number.isFinite(watchedDelta) && watchedDelta > 0) {
    $inc.watchedSeconds = Math.floor(watchedDelta);
  }
  if (type === 'class_completed') {
    $set.status = 'completed';
    $set.completedAt = occurredAt;
  }

  const update: Record<string, unknown> = { $set, $setOnInsert };
  if (Object.keys($inc).length) update.$inc = $inc;

  await CourseClassProgress.findOneAndUpdate(
    { userId, courseClassId },
    update,
    { upsert: true }
  );
}

/** Recalcula el resumen desde los eventos (fuente de verdad). */
export async function recomputeUserProductStats(
  userId: mongoose.Types.ObjectId | string,
  productId: mongoose.Types.ObjectId | string
) {
  const uid = new mongoose.Types.ObjectId(String(userId));
  const pid = new mongoose.Types.ObjectId(String(productId));

  const existing = await UserProductStats.findOne({ userId: uid, productId: pid }).lean();
  const weeklyGoalDays = Math.min(
    7,
    Math.max(1, Number(existing?.weeklyGoalDays) || 2)
  );

  const events = await ActivityEvent.find({ userId: uid, productId: pid })
    .sort({ occurredAt: 1 })
    .select('type refId occurredAt metadata dayKey')
    .lean();

  const weekKeys = weekDayKeysMontevideo();
  const weekKeySet = new Set(weekKeys);
  const currentWeekKey = weekKeyMontevideo();

  let practiceSecondsTotal = 0;
  let practiceSecondsThisWeek = 0;
  const practiceDayKeys = new Set<string>();
  const activeDayKeysThisWeek = new Set<string>();
  const practiceSecondsByDayKey = new Map<string, number>();
  const completedClassIds = new Set<string>();
  let livesAttended = 0;
  let lastActivityAt: Date | null = null;

  // Semanas activas: por weekKey → set de dayKeys con práctica
  const practiceDaysByCivilWeek = new Map<string, Set<string>>();

  for (const ev of events) {
    const at = ev.occurredAt ? new Date(ev.occurredAt) : null;
    if (at && (!lastActivityAt || at > lastActivityAt)) lastActivityAt = at;
    const dk = ev.dayKey || (at ? dayKeyMontevideo(at) : '');
    const wk = at ? weekKeyMontevideo(at) : '';

    if (PRACTICE_TYPES.has(ev.type) && dk) {
      practiceDayKeys.add(dk);
      if (weekKeySet.has(dk)) activeDayKeysThisWeek.add(dk);
      if (wk) {
        if (!practiceDaysByCivilWeek.has(wk)) practiceDaysByCivilWeek.set(wk, new Set());
        practiceDaysByCivilWeek.get(wk)!.add(dk);
      }
    }

    if (ev.type === 'class_progress') {
      const delta = Number(ev.metadata?.watchedSeconds ?? ev.metadata?.deltaSec ?? 0);
      if (delta > 0) {
        practiceSecondsTotal += delta;
        if (dk && weekKeySet.has(dk)) practiceSecondsThisWeek += delta;
        if (dk) {
          practiceSecondsByDayKey.set(
            dk,
            (practiceSecondsByDayKey.get(dk) || 0) + delta
          );
        }
      }
    }

    if (ev.type === 'class_completed' && ev.refId) {
      completedClassIds.add(String(ev.refId));
    }

    if (ev.type === 'live_attended') {
      livesAttended += 1;
    }
  }

  // Semanas activas acumuladas: semanas civiles donde días ≥ meta
  let activeWeeksTotal = 0;
  let lastCountedActiveWeekKey = '';
  for (const [wk, days] of practiceDaysByCivilWeek) {
    if (days.size >= weeklyGoalDays) {
      activeWeeksTotal += 1;
      if (wk > lastCountedActiveWeekKey) lastCountedActiveWeekKey = wk;
    }
  }
  // No contar la semana actual incompleta dos veces en el futuro: ya está incluida si cumplió.

  // processWeek desde evaluación inicial
  const initial = await PhysicalAssessment.findOne({
    userId: uid,
    productId: pid,
    moment: 'week_0',
    status: 'completed',
  })
    .select('completedAt')
    .lean();
  const processWeek = processWeekFromInitial(initial?.completedAt || null);
  const processComplete = processIsComplete(initial?.completedAt || null);

  // moduleProgress: % clases completed por timelineIndex
  const classes = await CourseClass.find({
    productId: pid,
    visibleInLibrary: { $ne: false },
  })
    .select('_id timelineIndex')
    .lean();

  const byModule = new Map<string, { total: number; done: number }>();
  for (const cls of classes) {
    const key = moduleKeyFromTimeline(cls.timelineIndex);
    const entry = byModule.get(key) || { total: 0, done: 0 };
    entry.total += 1;
    if (completedClassIds.has(String(cls._id))) entry.done += 1;
    byModule.set(key, entry);
  }
  const moduleProgress: Record<string, number> = {};
  for (const [key, { total, done }] of byModule) {
    moduleProgress[key] = total > 0 ? Math.round((done / total) * 100) : 0;
  }

  // Calendario de constancia por semana del proceso (1–12)
  const practiceDaysByProcessWeek: Record<string, string[]> = {};
  if (initial?.completedAt) {
    const start = new Date(initial.completedAt);
    for (const dk of practiceDayKeys) {
      const [y, m, d] = dk.split('-').map(Number);
      const dayDate = new Date(Date.UTC(y, m - 1, d, 15)); // noon-ish UY
      const days = Math.max(
        0,
        Math.floor((dayDate.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
      );
      const week = Math.min(12, Math.max(1, Math.floor(days / 7) + 1));
      const k = String(week);
      if (!practiceDaysByProcessWeek[k]) practiceDaysByProcessWeek[k] = [];
      if (!practiceDaysByProcessWeek[k].includes(dk)) {
        practiceDaysByProcessWeek[k].push(dk);
      }
    }
  }

  const practiceMinutesByDayKey: Record<string, number> = {};
  for (const [dk, secs] of practiceSecondsByDayKey) {
    practiceMinutesByDayKey[dk] = Math.round(secs / 60);
  }
  // Días con práctica sin minutos de video (p. ej. en vivo): marcar al menos 1 min
  for (const dk of practiceDayKeys) {
    if (!practiceMinutesByDayKey[dk]) practiceMinutesByDayKey[dk] = 1;
  }

  const doc = await UserProductStats.findOneAndUpdate(
    { userId: uid, productId: pid },
    {
      $set: {
        practiceMinutesTotal: Math.round(practiceSecondsTotal / 60),
        practiceMinutesThisWeek: Math.round(practiceSecondsThisWeek / 60),
        activeDaysThisWeek: activeDayKeysThisWeek.size,
        weeklyGoalDays,
        activeWeeksTotal,
        classesCompleted: completedClassIds.size,
        moduleProgress,
        livesAttended,
        processWeek,
        processComplete,
        lastActivityAt,
        practiceDaysByProcessWeek,
        practiceMinutesByDayKey,
        activeDayKeysThisWeek: [...activeDayKeysThisWeek].sort(),
        lastCountedActiveWeekKey:
          lastCountedActiveWeekKey || existing?.lastCountedActiveWeekKey || '',
      },
    },
    { upsert: true, new: true }
  ).lean();

  return serializeStats(doc);
}

export function serializeStats(doc: any) {
  if (!doc) return null;
  const moduleProgress =
    doc.moduleProgress instanceof Map
      ? Object.fromEntries(doc.moduleProgress)
      : doc.moduleProgress && typeof doc.moduleProgress === 'object'
        ? { ...doc.moduleProgress }
        : {};
  const practiceDaysByProcessWeek =
    doc.practiceDaysByProcessWeek instanceof Map
      ? Object.fromEntries(doc.practiceDaysByProcessWeek)
      : doc.practiceDaysByProcessWeek && typeof doc.practiceDaysByProcessWeek === 'object'
        ? { ...doc.practiceDaysByProcessWeek }
        : {};
  const practiceMinutesByDayKey =
    doc.practiceMinutesByDayKey instanceof Map
      ? Object.fromEntries(doc.practiceMinutesByDayKey)
      : doc.practiceMinutesByDayKey && typeof doc.practiceMinutesByDayKey === 'object'
        ? { ...doc.practiceMinutesByDayKey }
        : {};

  return {
    practiceMinutesTotal: Number(doc.practiceMinutesTotal) || 0,
    practiceMinutesThisWeek: Number(doc.practiceMinutesThisWeek) || 0,
    activeDaysThisWeek: Number(doc.activeDaysThisWeek) || 0,
    weeklyGoalDays: Number(doc.weeklyGoalDays) || 2,
    activeWeeksTotal: Number(doc.activeWeeksTotal) || 0,
    classesCompleted: Number(doc.classesCompleted) || 0,
    moduleProgress,
    livesAttended: Number(doc.livesAttended) || 0,
    processWeek: Number(doc.processWeek) || 0,
    processComplete: Boolean(doc.processComplete),
    lastActivityAt: doc.lastActivityAt
      ? new Date(doc.lastActivityAt).toISOString()
      : null,
    practiceDaysByProcessWeek,
    practiceMinutesByDayKey,
    activeDayKeysThisWeek: Array.isArray(doc.activeDayKeysThisWeek)
      ? doc.activeDayKeysThisWeek
      : [],
    weekDayKeys: weekDayKeysMontevideo(),
  };
}

export async function setWeeklyGoalDays(
  userId: string | mongoose.Types.ObjectId,
  productId: string | mongoose.Types.ObjectId,
  days: number
) {
  const goal = Math.min(7, Math.max(1, Math.round(Number(days) || 2)));
  await UserProductStats.findOneAndUpdate(
    {
      userId: new mongoose.Types.ObjectId(String(userId)),
      productId: new mongoose.Types.ObjectId(String(productId)),
    },
    { $set: { weeklyGoalDays: goal }, $setOnInsert: { userId, productId } },
    { upsert: true }
  );
  return recomputeUserProductStats(userId, productId);
}
