/** Totales de Progreso derivados de los mismos registros que pinta la grilla. */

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

export function minutesFromDayMap(minutesByDay) {
  return Object.values(minutesByDay || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

export function summarizePractice(stats) {
  const minutesByDay = stats?.practiceMinutesByDayKey || {};
  const byWeek = stats?.practiceDaysByProcessWeek || {};
  const days = practiceDayKeys(minutesByDay, byWeek);
  const minutes = minutesFromDayMap(minutesByDay);
  return {
    practiceDaysTotal: days.size,
    paintedWeeks: paintedWeekCount(byWeek),
    practiceMinutesTotal: minutes > 0 ? minutes : Number(stats?.practiceMinutesTotal) || 0,
    classesCompleted: Number(stats?.classesCompleted) || 0,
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
  if (paintedDays.size !== summary.practiceDaysTotal && Object.keys(minutesByDay).length > 0) {
    errors.push('Los días de la grilla no coinciden con los días del resumen.');
  }
  if (paintedWeekCount(byWeek) !== summary.paintedWeeks) {
    errors.push('Las semanas pintadas no coinciden con la línea de constancia.');
  }
  if (Object.keys(minutesByDay).length && minutesFromDayMap(minutesByDay) !== summary.practiceMinutesTotal) {
    errors.push('Los minutos de la línea no coinciden con los minutos de la grilla.');
  }
  return errors;
}
