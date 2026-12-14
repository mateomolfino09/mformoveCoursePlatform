const DAY_MS = 24 * 60 * 60 * 1000;

/** Semana del proceso de 12 semanas desde la evaluación inicial. */
export function processWeekFromInitial(
  completedAt: Date | string | null | undefined,
  week12AfterDays = 84,
  now = new Date()
): number {
  if (!completedAt) return 0;
  const start = new Date(completedAt);
  if (Number.isNaN(start.getTime())) return 0;
  const days = Math.max(0, Math.floor((now.getTime() - start.getTime()) / DAY_MS));
  const span = Math.max(1, Number(week12AfterDays) || 84);
  if (days >= span) return 12;
  return Math.min(12, Math.max(1, Math.floor(days / 7) + 1));
}

/** El proceso de 12 semanas ya terminó y el alumno está en continuidad. */
export function processIsComplete(
  completedAt: Date | string | null | undefined,
  week12AfterDays = 84,
  now = new Date()
): boolean {
  if (!completedAt) return false;
  const start = new Date(completedAt);
  if (Number.isNaN(start.getTime())) return false;
  const days = Math.max(0, Math.floor((now.getTime() - start.getTime()) / DAY_MS));
  return days >= Math.max(1, Number(week12AfterDays) || 84);
}
