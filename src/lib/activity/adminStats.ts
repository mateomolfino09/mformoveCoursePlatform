import mongoose from 'mongoose';
import ActivityEvent from '../../models/activityEventModel.js';
import UserProductStats from '../../models/userProductStatsModel.js';
import Users from '../../models/userModel.js';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import { dayKeyMontevideo, weekDayKeysMontevideo } from './montevideo';
import { recomputeUserProductStats, serializeStats } from './recordActivity';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function getStudentActivityTimeline(
  userId: string,
  productId: string,
  limit = 100
) {
  const events = await ActivityEvent.find({
    userId: new mongoose.Types.ObjectId(userId),
    productId: new mongoose.Types.ObjectId(productId),
  })
    .sort({ occurredAt: -1 })
    .limit(limit)
    .lean();

  let statsDoc = await UserProductStats.findOne({
    userId,
    productId,
  }).lean();
  if (!statsDoc) {
    return {
      events,
      stats: await recomputeUserProductStats(userId, productId),
    };
  }
  return { events, stats: serializeStats(statsDoc) };
}

export async function getGroupActivityPanel(productId: string) {
  const pid = new mongoose.Types.ObjectId(productId);
  const students = await Users.find({
    'cursosAdquiridos.productoId': pid,
    $or: [
      { 'cursosAdquiridos.status': { $exists: false } },
      { 'cursosAdquiridos.status': 'active' },
    ],
  })
    .select('name email mentorship cursosAdquiridos')
    .lean();

  const studentIds = students.map((s) => s._id);
  const [statsList, initials, firstClasses] = await Promise.all([
    UserProductStats.find({ productId: pid, userId: { $in: studentIds } }).lean(),
    PhysicalAssessment.find({
      productId: pid,
      moment: 'week_0',
      status: 'completed',
    })
      .select('userId completedAt')
      .lean(),
    ActivityEvent.find({
      productId: pid,
      type: 'class_completed',
    })
      .select('userId occurredAt')
      .lean(),
  ]);

  const statsByUser = new Map(statsList.map((s) => [String(s.userId), s]));
  const initialByUser = new Map(
    initials.map((a) => [String(a.userId), a.completedAt])
  );
  const firstClassByUser = new Map<string, Date>();
  for (const ev of firstClasses) {
    const key = String(ev.userId);
    const at = new Date(ev.occurredAt);
    const prev = firstClassByUser.get(key);
    if (!prev || at < prev) firstClassByUser.set(key, at);
  }

  const weekKeys = new Set(weekDayKeysMontevideo());
  const now = Date.now();
  let assessed = 0;
  let firstClassIn7 = 0;
  let activeThisWeek = 0;
  let practiceDaysSum = 0;
  const moduleSum = { percibir: 0, ordenar: 0, construir: 0 };
  let moduleCount = 0;

  const needHelp: Array<{
    userId: string;
    name: string;
    email: string;
    reason: string;
    lastActivityAt: string | null;
  }> = [];

  for (const student of students) {
    const id = String(student._id);
    const stats = statsByUser.get(id);
    const initialAt = initialByUser.get(id);
    if (initialAt) assessed += 1;

    const entry = (student.cursosAdquiridos || []).find(
      (e: any) => String(e.productoId) === String(productId)
    );
    const accessStart = entry?.createdAt
      ? new Date(entry.createdAt).getTime()
      : entry?.startDate
        ? new Date(entry.startDate).getTime()
        : null;

    const firstClass = firstClassByUser.get(id);
    if (
      firstClass &&
      accessStart &&
      firstClass.getTime() - accessStart <= 7 * DAY_MS
    ) {
      firstClassIn7 += 1;
    }

    const activeDays = Array.isArray(stats?.activeDayKeysThisWeek)
      ? stats.activeDayKeysThisWeek.filter((d: string) => weekKeys.has(d)).length
      : 0;
    if (activeDays > 0) activeThisWeek += 1;
    practiceDaysSum += Number(stats?.activeDaysThisWeek) || 0;

    const mp =
      stats?.moduleProgress instanceof Map
        ? Object.fromEntries(stats.moduleProgress)
        : stats?.moduleProgress || {};
    if (mp && typeof mp === 'object') {
      moduleSum.percibir += Number(mp.percibir) || 0;
      moduleSum.ordenar += Number(mp.ordenar) || 0;
      moduleSum.construir += Number(mp.construir) || 0;
      moduleCount += 1;
    }

    const lastAt = stats?.lastActivityAt ? new Date(stats.lastActivityAt) : null;
    const daysSince = lastAt
      ? (now - lastAt.getTime()) / DAY_MS
      : accessStart
        ? (now - accessStart) / DAY_MS
        : 999;

    const noInitialAfter7 =
      !initialAt && accessStart != null && (now - accessStart) / DAY_MS >= 7;
    const inactive10 = daysSince >= 10;

    if (noInitialAfter7 || inactive10) {
      needHelp.push({
        userId: id,
        name: student.name || '',
        email: student.email || '',
        reason: noInitialAfter7
          ? 'Sin evaluación inicial a los 7 días'
          : 'Sin actividad hace 10 días o más',
        lastActivityAt: lastAt ? lastAt.toISOString() : null,
      });
    }
  }

  const total = students.length || 1;

  /** Alumnos con ≥1 día de práctica por semana de proceso (1–12). */
  const weeklyActiveCounts = Array.from({ length: 12 }, () => 0);
  for (const stats of statsList) {
    const byWeek =
      stats?.practiceDaysByProcessWeek instanceof Map
        ? Object.fromEntries(stats.practiceDaysByProcessWeek)
        : stats?.practiceDaysByProcessWeek || {};
    for (let w = 1; w <= 12; w += 1) {
      const days = byWeek[String(w)] || byWeek[w as unknown as string] || [];
      if (Array.isArray(days) && days.length > 0) {
        weeklyActiveCounts[w - 1] += 1;
      }
    }
  }
  const weeklyActive = weeklyActiveCounts.map((activos, i) => ({
    week: `S${i + 1}`,
    activos,
  }));

  return {
    totals: {
      students: students.length,
      assessmentRate: Math.round((assessed / total) * 100),
      firstClassIn7Rate: Math.round((firstClassIn7 / total) * 100),
      activeThisWeekRate: Math.round((activeThisWeek / total) * 100),
      avgPracticeDaysThisWeek:
        Math.round((practiceDaysSum / total) * 10) / 10,
      moduleAvg: {
        percibir: moduleCount
          ? Math.round(moduleSum.percibir / moduleCount)
          : 0,
        ordenar: moduleCount ? Math.round(moduleSum.ordenar / moduleCount) : 0,
        construir: moduleCount
          ? Math.round(moduleSum.construir / moduleCount)
          : 0,
      },
    },
    weeklyActive,
    needHelp: needHelp.sort((a, b) => {
      const ta = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0;
      const tb = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0;
      return ta - tb;
    }),
    asOf: dayKeyMontevideo(),
  };
}

export async function exportStatsCsv(productId: string): Promise<string> {
  const stats = await UserProductStats.find({ productId }).lean();
  const userIds = stats.map((s) => s.userId);
  const users = await Users.find({ _id: { $in: userIds } })
    .select('name email')
    .lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));

  const header = [
    'userId',
    'name',
    'email',
    'practiceMinutesTotal',
    'practiceMinutesThisWeek',
    'activeDaysThisWeek',
    'weeklyGoalDays',
    'activeWeeksTotal',
    'classesCompleted',
    'livesAttended',
    'processWeek',
    'lastActivityAt',
    'percibir',
    'ordenar',
    'construir',
  ].join(',');

  const rows = stats.map((s) => {
    const u = byId.get(String(s.userId));
    const mp =
      s.moduleProgress instanceof Map
        ? Object.fromEntries(s.moduleProgress)
        : s.moduleProgress || {};
    return [
      String(s.userId),
      csvEscape(u?.name || ''),
      csvEscape(u?.email || ''),
      s.practiceMinutesTotal || 0,
      s.practiceMinutesThisWeek || 0,
      s.activeDaysThisWeek || 0,
      s.weeklyGoalDays || 2,
      s.activeWeeksTotal || 0,
      s.classesCompleted || 0,
      s.livesAttended || 0,
      s.processWeek || 0,
      s.lastActivityAt ? new Date(s.lastActivityAt).toISOString() : '',
      Number(mp.percibir) || 0,
      Number(mp.ordenar) || 0,
      Number(mp.construir) || 0,
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
