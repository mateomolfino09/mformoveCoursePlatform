/** Totales de Progreso derivados de los mismos registros que pinta la grilla. */

const DAY_MS = 24 * 60 * 60 * 1000;

export function practiceDayKeys(minutesByDay, byWeek) {
  const keys = new Set();
  for (const dayKey of Object.keys(minutesByDay || {})) {
    if (dayKey) keys.add(dayKey);
  }
  for (const days of Object.values(byWeek || {})) {
    for (const dayKey of days || []) {
      if (dayKey) keys.add(dayKey);
    }
  }
  return keys;
}

export function paintedWeekCount(byWeek) {
  let count = 0;
  for (const days of Object.values(byWeek || {})) {
    if ((days || []).length) count += 1;
  }
  return count;
}

/** Minutos reales. Un día practicado sin minutos suma 0. */
export function minutesFromDayMap(minutesByDay) {
  return Object.values(minutesByDay || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

export function addDayKey(dayKey, days) {
  const [y, m, d] = String(dayKey || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
}

/** Lunes de la semana civil que contiene el día. */
export function civilWeekStart(dayKey) {
  const [y, m, d] = String(dayKey || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const offset = (utcDay + 6) % 7;
  return addDayKey(dayKey, -offset);
}

/** Semana activa: al menos un día practicado de lunes a domingo. */
export function activeCivilWeekCount(dayKeys) {
  const weeks = new Set();
  for (const dayKey of dayKeys || []) {
    const start = civilWeekStart(dayKey);
    if (start) weeks.add(start);
  }
  return weeks.size;
}

/**
 * Semana del proceso, sin tope. Un día posterior a la semana 12 devuelve 13 o más.
 * Usa el mismo corte que el calendario del proceso.
 */
export function processWeekIndex(completedAt, dayKey) {
  if (!completedAt || !dayKey) return 0;
  const start = new Date(completedAt);
  if (Number.isNaN(start.getTime())) return 0;
  const [y, m, d] = String(dayKey).split('-').map(Number);
  if (!y || !m || !d) return 0;
  const dayDate = new Date(Date.UTC(y, m - 1, d, 15));
  const days = Math.max(0, Math.floor((dayDate.getTime() - start.getTime()) / DAY_MS));
  return Math.floor(days / 7) + 1;
}

/** Días del proceso, solo semanas 1 a 12. Lo posterior no cae en S12. */
export function bucketProcessWeeks(completedAt, dayKeys) {
  const byWeek = {};
  for (const dayKey of dayKeys || []) {
    const week = processWeekIndex(completedAt, dayKey);
    if (week < 1 || week > 12) continue;
    const key = String(week);
    if (!byWeek[key]) byWeek[key] = [];
    if (!byWeek[key].includes(dayKey)) byWeek[key].push(dayKey);
  }
  return byWeek;
}

/** Las 12 semanas civiles que terminan en la semana de `todayKey`. */
export function recentCivilWeekStarts(todayKey) {
  const current = civilWeekStart(todayKey);
  if (!current) return [];
  return Array.from({ length: 12 }, (_, index) => addDayKey(current, (index - 11) * 7));
}

export function daysInWeek(dayKeys, weekStart) {
  return [...(dayKeys || [])].filter((dayKey) => civilWeekStart(dayKey) === weekStart).sort();
}

export function summarizePractice(stats) {
  const minutesByDay = stats?.practiceMinutesByDayKey || {};
  const byWeek = stats?.practiceDaysByProcessWeek || {};
  const days = practiceDayKeys(minutesByDay, byWeek);
  return {
    practiceDaysTotal: days.size,
    paintedWeeks: paintedWeekCount(byWeek),
    practiceMinutesTotal: minutesFromDayMap(minutesByDay),
    classesCompleted: Number(stats?.classesCompleted) || 0,
    activeCivilWeeks: activeCivilWeekCount(days),
  };
}

/** Línea y grilla del período visible. */
export function summarizeVisibleDays(dayKeys, minutesByDay) {
  const days = [...new Set(dayKeys || [])].filter(Boolean);
  let minutes = 0;
  let missingMinutes = false;
  for (const dayKey of days) {
    const value = Number(minutesByDay?.[dayKey]) || 0;
    minutes += value;
    if (value <= 0) missingMinutes = true;
  }
  return {
    practiceDays: days.length,
    paintedWeeks: activeCivilWeekCount(days),
    practiceMinutes: minutes,
    showMinutes: days.length > 0 && !missingMinutes,
  };
}

export function progressConsistencyErrors(stats) {
  const summary = summarizePractice(stats);
  const errors = [];
  const byWeek = stats?.practiceDaysByProcessWeek || {};
  const minutesByDay = stats?.practiceMinutesByDayKey || {};
  const paintedDays = new Set();
  for (const days of Object.values(byWeek)) {
    for (const dayKey of days || []) paintedDays.add(dayKey);
  }
  if (summary.classesCompleted > 0 && summary.practiceDaysTotal === 0) {
    errors.push('Hay clases hechas y los días de práctica dan 0.');
  }
  if (!stats?.processComplete && paintedDays.size !== summary.practiceDaysTotal && Object.keys(minutesByDay).length > 0) {
    errors.push('Los días de la grilla no coinciden con los días del resumen.');
  }
  if (paintedWeekCount(byWeek) !== summary.paintedWeeks) {
    errors.push('Las semanas pintadas no coinciden con la línea de constancia.');
  }
  if (Object.keys(minutesByDay).length && minutesFromDayMap(minutesByDay) !== summary.practiceMinutesTotal) {
    errors.push('Los minutos no coinciden con los minutos de la grilla.');
  }
  return errors;
}
