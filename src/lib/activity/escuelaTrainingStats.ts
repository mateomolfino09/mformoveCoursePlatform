import mongoose from 'mongoose';
import PracticeLog from '../../models/practiceLogModel';
import { dayKeyMontevideo } from './montevideo';
import { addDayKey, bucketProcessWeeks, civilWeekStart } from './progressConsistency.mjs';

type TrainingLog = {
  _id: mongoose.Types.ObjectId;
  completedAt?: Date | string | null;
  sessionId?: string;
  sessionCode?: string;
  kind?: string;
  status?: string;
};

function sessionCountTone(count: number) {
  if (count >= 3) return 30;
  if (count === 2) return 12;
  if (count >= 1) return 1;
  return 0;
}

/** Días y clases de la sección Entrenar. No usa las prácticas de Cuerpo Autónomo. */
export async function escuelaEntrenarPracticeStats({
  userId,
  escuelaId,
  processStart,
  weeklyGoalDays,
}: {
  userId: mongoose.Types.ObjectId | string;
  escuelaId: mongoose.Types.ObjectId | string;
  processStart?: Date | string | null;
  weeklyGoalDays: number;
}) {
  const logs = (await PracticeLog.find({
    userId: new mongoose.Types.ObjectId(String(userId)),
    escuelaId: new mongoose.Types.ObjectId(String(escuelaId)),
    status: 'completed',
    $or: [
      { kind: 'guiada' },
      { sessionId: { $nin: ['', null] } },
    ],
  })
    .select('_id completedAt sessionId sessionCode kind status')
    .sort({ completedAt: -1 })
    .lean()) as TrainingLog[];

  const sessionsByDay = new Map<string, number>();
  for (const log of logs) {
    if (!log.completedAt) continue;
    const dayKey = dayKeyMontevideo(new Date(log.completedAt));
    if (!dayKey) continue;
    sessionsByDay.set(dayKey, (sessionsByDay.get(dayKey) || 0) + 1);
  }

  const dayKeys = [...sessionsByDay.keys()].sort();
  const weekStart = civilWeekStart(dayKeyMontevideo());
  const weekKeys = new Set(Array.from({ length: 7 }, (_, index) => addDayKey(weekStart, index)));
  const activeDayKeysThisWeek = dayKeys.filter((dayKey) => weekKeys.has(dayKey));
  const practiceMinutesByDayKey: Record<string, number> = {};
  for (const [dayKey, count] of sessionsByDay) {
    practiceMinutesByDayKey[dayKey] = sessionCountTone(count);
  }

  return {
    logs,
    classesCompleted: logs.length,
    practiceDaysTotal: dayKeys.length,
    activeDaysThisWeek: activeDayKeysThisWeek.length,
    weeklyGoalDays,
    practiceDaysByProcessWeek: processStart ? bucketProcessWeeks(processStart, dayKeys) : {},
    practiceMinutesByDayKey,
    activeDayKeysThisWeek,
  };
}
